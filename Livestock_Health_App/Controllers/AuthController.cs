using System.ComponentModel.DataAnnotations;
using System.Data.SqlClient;
using System.Security.Claims;
using System.Text.Json;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;

namespace Livestock_Health_App.Controllers
{
    public record LoginRequest(
        [Required, EmailAddress] string Email,
        [Required] string Password);

    public record RegisterRequest(
        [Required] string FullName,
        [Required, EmailAddress] string Email,
        [Required, Phone] string Phone,
        [Required, MinLength(8)] string Password,
        [Required, RegularExpression("^(Farmer|Veterinarian)$", ErrorMessage = "Select a valid registration role.")] string Role,
        int? ClinicId);

    public record MfaCodeRequest([Required] string Code);

    [Route("api/[controller]")]
    public class AuthController : ApiControllerBase
    {
        private readonly AuditService _audit;
        private readonly IMemoryCache _cache;

        public AuthController(IConfiguration config, AuditService audit, IMemoryCache cache) : base(config)
        {
            _audit = audit;
            _cache = cache;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet("me")]
        [Authorize]
        public async Task<IActionResult> Me()
        {
            await using var conn = await OpenConnectionAsync();
            const string sql = "SELECT mfa_enabled, is_verified FROM Users WHERE user_ID = @Id";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", CurrentUserId);
            bool mfaEnabled = false;
            bool isVerified = false;
            await using var r = await cmd.ExecuteReaderAsync();
            if (await r.ReadAsync())
            {
                mfaEnabled = r.GetBoolean(0);
                isVerified = r.GetBoolean(1);
            }
            bool mfaRequired = CurrentUserRole is "Veterinarian" or "Admin";

            return Ok(new
            {
                userId = CurrentUserId,
                fullName = User.Identity?.Name ?? "",
                role = CurrentUserRole,
                mfaEnabled,
                mfaRequired,
                isVerified
            });
        }

        [HttpGet("clinics")]
        [AllowAnonymous]
        public async Task<IActionResult> GetRegistrationClinics()
        {
            var clinics = await _cache.GetOrCreateAsync("clinics_cache", async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
                await using var conn = OpenConnection();
                const string sql = "SELECT clinic_ID, clinic_name, district FROM Clinics ORDER BY district, clinic_name";
                await using var cmd = new SqlCommand(sql, conn);
                await using var r = await cmd.ExecuteReaderAsync();

                var list = new List<object>();
                while (await r.ReadAsync())
                {
                    list.Add(new
                    {
                        clinicId = r.GetInt32(0),
                        clinicName = r.GetString(1),
                        district = r.GetString(2)
                    });
                }
                return list;
            });

            return Ok(clinics);
        }

        [HttpPost("login")]
        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            int userId;
            string fullName, email, role, passwordHash;
            bool mfaEnabled;

            await using (var conn = OpenConnection())
            {
                const string sql = @"
                    SELECT user_ID, full_name, email, role, passwordHash, mfa_enabled
                    FROM Users WHERE email = @Email";
                await using var command = new SqlCommand(sql, conn);
                command.Parameters.AddWithValue("@Email", request.Email.Trim());

                await using var reader = await command.ExecuteReaderAsync();
                if (!await reader.ReadAsync())
                {
                    await _audit.LogAsync(null, request.Email.Trim(), "LOGIN_FAILED", "Auth", ClientIp, false, "Unknown email");
                    return Unauthorized(new { message = "Invalid email or password." });
                }

                userId = reader.GetInt32(0);
                fullName = reader.GetString(1);
                email = reader.GetString(2);
                role = reader.GetString(3);
                passwordHash = reader.GetString(4);
                mfaEnabled = reader.GetBoolean(5);
            }

            if (!BCrypt.Net.BCrypt.Verify(request.Password, passwordHash))
            {
                await _audit.LogAsync(userId, email, "LOGIN_FAILED", "Auth", ClientIp, false, "Wrong password");
                return Unauthorized(new { message = "Invalid email or password." });
            }

            bool mfaRequired = role is "Veterinarian" or "Admin";

            if (mfaEnabled)
            {
                var pendingClaims = new List<Claim>
                {
                    new(ClaimTypes.NameIdentifier, userId.ToString()),
                    new(ClaimTypes.Name, fullName),
                    new(ClaimTypes.Email, email),
                    new(ClaimTypes.Role, role)
                };
                var pendingIdentity = new ClaimsIdentity(pendingClaims, "MfaPending");
                await HttpContext.SignInAsync("MfaPending", new ClaimsPrincipal(pendingIdentity));
                await _audit.LogAsync(userId, email, "MFA_CHALLENGE_ISSUED", "Auth", ClientIp, true);

                return Ok(new
                {
                    requiresMfa = true,
                    mfaSetupRequired = false,
                    userId,
                    fullName,
                    role,
                    mfaEnabled = true,
                    mfaRequired
                });
            }

            await SignInMainSessionAsync(userId, fullName, email, role);
            await _audit.LogAsync(userId, email, "LOGIN_SUCCESS", "Auth", ClientIp, true);

            return Ok(new
            {
                requiresMfa = false,
                mfaSetupRequired = mfaRequired,
                userId,
                fullName,
                role,
                mfaEnabled = false,
                mfaRequired
            });
        }

        [HttpPost("mfa/setup")]
        [Authorize]
        public async Task<IActionResult> SetupMfa()
        {
            string email = User.FindFirstValue(ClaimTypes.Email) ?? User.Identity?.Name ?? $"user-{CurrentUserId}";
            string secret = TotpService.GenerateSecret();

            await using var conn = OpenConnection();
            const string sql = "UPDATE Users SET mfa_secret = @Secret WHERE user_ID = @Id";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Secret", secret);
            cmd.Parameters.AddWithValue("@Id", CurrentUserId);
            await cmd.ExecuteNonQueryAsync();

            var otpauthUri = TotpService.BuildOtpAuthUri("LivestockHealthRW", email, secret);
            return Ok(new { secret, otpauthUri });
        }

        [HttpPost("mfa/verify")]
        [Authorize]
        [EnableRateLimiting("auth")]
        public async Task<IActionResult> VerifyMfaSetup([FromBody] MfaCodeRequest request)
        {
            await using var conn = OpenConnection();
            string? secret;
            string email = User.FindFirstValue(ClaimTypes.Email) ?? "";
            await using (var cmd = new SqlCommand("SELECT mfa_secret, email FROM Users WHERE user_ID = @Id", conn))
            {
                cmd.Parameters.AddWithValue("@Id", CurrentUserId);
                await using var r = await cmd.ExecuteReaderAsync();
                if (!await r.ReadAsync() || r.IsDBNull(0))
                    return BadRequest(new { message = "MFA setup has not been started." });
                secret = r.GetString(0);
                email = r.GetString(1);
            }

            if (!TotpService.VerifyCode(secret, request.Code))
            {
                await _audit.LogAsync(CurrentUserId, email, "MFA_SETUP_FAILED", "Auth", ClientIp, false);
                return BadRequest(new { message = "Invalid 6-digit authenticator code." });
            }

            var recoveryCodes = TotpService.GenerateRecoveryCodes();
            var hashedCodes = recoveryCodes.Select(c => BCrypt.Net.BCrypt.HashPassword(c)).ToList();
            var jsonHashes = JsonSerializer.Serialize(hashedCodes);

            await using (var upd = new SqlCommand(@"
                UPDATE Users
                SET mfa_enabled = 1, mfa_recovery_codes_hash = @Hashes
                WHERE user_ID = @Id", conn))
            {
                upd.Parameters.AddWithValue("@Hashes", jsonHashes);
                upd.Parameters.AddWithValue("@Id", CurrentUserId);
                await upd.ExecuteNonQueryAsync();
            }

            await _audit.LogAsync(CurrentUserId, email, "MFA_ENABLED", "Auth", ClientIp, true);
            return Ok(new { recoveryCodes, message = "Two-factor authentication is now enabled." });
        }

        [HttpPost("mfa/challenge")]
        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        public async Task<IActionResult> ChallengeMfa([FromBody] MfaCodeRequest request)
        {
            var pending = await HttpContext.AuthenticateAsync("MfaPending");
            if (!pending.Succeeded || pending.Principal == null)
                return Unauthorized(new { message = "MFA session expired. Please log in again." });

            int userId = int.Parse(pending.Principal.FindFirstValue(ClaimTypes.NameIdentifier)!);
            string fullName = pending.Principal.Identity?.Name ?? "";
            string email = pending.Principal.FindFirstValue(ClaimTypes.Email) ?? "";
            string role = pending.Principal.FindFirstValue(ClaimTypes.Role) ?? "";

            await using var conn = OpenConnection();
            string? secret = null;
            string? hashesJson = null;

            await using (var cmd = new SqlCommand(
                "SELECT mfa_secret, mfa_recovery_codes_hash FROM Users WHERE user_ID = @Id AND mfa_enabled = 1", conn))
            {
                cmd.Parameters.AddWithValue("@Id", userId);
                await using var r = await cmd.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    return Unauthorized(new { message = "MFA is not configured for this account." });
                secret = r.IsDBNull(0) ? null : r.GetString(0);
                hashesJson = r.IsDBNull(1) ? null : r.GetString(1);
            }

            bool verified = secret != null && TotpService.VerifyCode(secret, request.Code);

            if (!verified && !string.IsNullOrEmpty(hashesJson))
            {
                var hashes = JsonSerializer.Deserialize<List<string>>(hashesJson) ?? [];
                var normalized = request.Code.Trim().ToUpperInvariant();
                int matchIdx = hashes.FindIndex(h => BCrypt.Net.BCrypt.Verify(normalized, h));
                if (matchIdx >= 0)
                {
                    verified = true;
                    hashes.RemoveAt(matchIdx);
                    await using var upd = new SqlCommand(
                        "UPDATE Users SET mfa_recovery_codes_hash = @Hashes WHERE user_ID = @Id", conn);
                    upd.Parameters.AddWithValue("@Hashes", JsonSerializer.Serialize(hashes));
                    upd.Parameters.AddWithValue("@Id", userId);
                    await upd.ExecuteNonQueryAsync();
                    await _audit.LogAsync(userId, email, "MFA_RECOVERY_CODE_USED", "Auth", ClientIp, true);
                }
            }

            if (!verified)
            {
                await _audit.LogAsync(userId, email, "MFA_CHALLENGE_FAILED", "Auth", ClientIp, false);
                return Unauthorized(new { message = "Invalid authenticator or recovery code." });
            }

            await HttpContext.SignOutAsync("MfaPending");
            await SignInMainSessionAsync(userId, fullName, email, role);
            await _audit.LogAsync(userId, email, "LOGIN_SUCCESS_MFA", "Auth", ClientIp, true);

            return Ok(new
            {
                userId,
                fullName,
                role,
                mfaEnabled = true,
                mfaRequired = role is "Veterinarian" or "Admin"
            });
        }

        [HttpPost("mfa/disable")]
        [Authorize]
        public async Task<IActionResult> DisableMfa([FromBody] MfaCodeRequest request)
        {
            if (CurrentUserRole is "Veterinarian" or "Admin")
                return BadRequest(new { message = "Two-factor authentication is mandatory for Veterinarian and Admin accounts." });

            await using var conn = OpenConnection();
            string? secret;
            string email = "";
            await using (var cmd = new SqlCommand("SELECT mfa_secret, email FROM Users WHERE user_ID = @Id AND mfa_enabled = 1", conn))
            {
                cmd.Parameters.AddWithValue("@Id", CurrentUserId);
                await using var r = await cmd.ExecuteReaderAsync();
                if (!await r.ReadAsync() || r.IsDBNull(0))
                    return BadRequest(new { message = "MFA is not enabled." });
                secret = r.GetString(0);
                email = r.GetString(1);
            }

            if (!TotpService.VerifyCode(secret, request.Code))
                return BadRequest(new { message = "Invalid authenticator code." });

            await using (var upd = new SqlCommand(
                "UPDATE Users SET mfa_enabled = 0, mfa_secret = NULL, mfa_recovery_codes_hash = NULL WHERE user_ID = @Id", conn))
            {
                upd.Parameters.AddWithValue("@Id", CurrentUserId);
                await upd.ExecuteNonQueryAsync();
            }

            await _audit.LogAsync(CurrentUserId, email, "MFA_DISABLED", "Auth", ClientIp, true);
            return Ok(new { message = "Two-factor authentication disabled." });
        }

        [HttpPost("register")]
        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            if (request.Role == "Veterinarian" && request.ClinicId == null)
                return BadRequest(new { message = "Please select a clinic for veterinarian registration." });

            try
            {
                string passwordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);
                await using var conn = OpenConnection();
                const string sql = @"
                    INSERT INTO Users (full_name, email, phone, passwordHash, role, clinic_ID)
                    VALUES (@FullName, @Email, @Phone, @Password, @Role, @ClinicId)";
                await using var command = new SqlCommand(sql, conn);
                command.Parameters.AddWithValue("@FullName", request.FullName.Trim());
                command.Parameters.AddWithValue("@Email", request.Email.Trim());
                command.Parameters.AddWithValue("@Phone", request.Phone.Trim());
                command.Parameters.AddWithValue("@Password", passwordHash);
                command.Parameters.AddWithValue("@Role", request.Role);
                command.Parameters.AddWithValue("@ClinicId",
                    request.Role == "Veterinarian" ? request.ClinicId!.Value : DBNull.Value);
                await command.ExecuteNonQueryAsync();

                await _audit.LogAsync(null, request.Email.Trim(), "REGISTER_SUCCESS", $"Role:{request.Role}", ClientIp, true);
                return Ok(new { message = "Registration successful. You can now log in." });
            }
            catch (SqlException ex) when (ex.Number == 2627 || ex.Number == 2601)
            {
                await _audit.LogAsync(null, request.Email.Trim(), "REGISTER_FAILED", "Auth", ClientIp, false, "Duplicate email");
                return Conflict(new { message = "An account with this email already exists." });
            }
        }

        [HttpPost("logout")]
        [Authorize]
        public async Task<IActionResult> Logout()
        {
            string email = User.FindFirstValue(ClaimTypes.Email) ?? "";
            await _audit.LogAsync(CurrentUserId, email, "LOGOUT", "Auth", ClientIp, true);
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            await HttpContext.SignOutAsync("MfaPending");
            return Ok(new { message = "Logged out." });
        }

        private async Task SignInMainSessionAsync(int userId, string fullName, string email, string role)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, userId.ToString()),
                new(ClaimTypes.Name, fullName),
                new(ClaimTypes.Email, email),
                new(ClaimTypes.Role, role)
            };
            var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(identity));
        }
    }
}
