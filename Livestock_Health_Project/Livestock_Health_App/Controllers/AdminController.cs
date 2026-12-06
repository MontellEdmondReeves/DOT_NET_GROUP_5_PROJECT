using System.Data.SqlClient;
using Livestock_Health_App.Pages.Admin;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace Livestock_Health_App.Controllers
{
    public class AuditLogRow
    {
        public int AuditId { get; set; }
        public int? UserId { get; set; }
        public string? UserEmail { get; set; }
        public string Action { get; set; } = "";
        public string? Entity { get; set; }
        public string? IpAddress { get; set; }
        public bool Success { get; set; }
        public string? Details { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    [Authorize(Roles = "Admin")]
    [Route("api/[controller]")]
    public class AdminController : ApiControllerBase
    {
        private readonly IMemoryCache _cache;
        private readonly AuditService _audit;

        public AdminController(IConfiguration config, IMemoryCache cache, AuditService audit) : base(config)
        {
            _cache = cache;
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        // ---------- Clinics ----------
        [HttpGet("clinics")]
        public async Task<IActionResult> GetClinics(
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            int offset = (page - 1) * pageSize;

            await using var conn = OpenConnection();
            var term = (search ?? "").Trim();

            const string countSql = @"
                SELECT COUNT(*)
                FROM Clinics c
                WHERE @Search = ''
                   OR c.clinic_name LIKE @Like
                   OR c.district LIKE @Like
                   OR c.sector LIKE @Like";
            await using (var countCmd = new SqlCommand(countSql, conn))
            {
                countCmd.Parameters.AddWithValue("@Search", term);
                countCmd.Parameters.AddWithValue("@Like", "%" + term + "%");
                Response.Headers["X-Total-Count"] = Convert.ToString(await countCmd.ExecuteScalarAsync()) ?? "0";
            }

            const string sql = @"
                SELECT c.clinic_ID, c.clinic_name, c.district, c.sector, c.cell, c.village,
                       COUNT(u.user_ID) AS vet_count,
                       STRING_AGG(u.full_name, ', ') WITHIN GROUP (ORDER BY u.full_name) AS vet_names
                FROM Clinics c
                LEFT JOIN Users u ON u.clinic_ID = c.clinic_ID AND u.role = 'Veterinarian'
                WHERE @Search = ''
                   OR c.clinic_name LIKE @Like
                   OR c.district LIKE @Like
                   OR c.sector LIKE @Like
                GROUP BY c.clinic_ID, c.clinic_name, c.district, c.sector, c.cell, c.village
                ORDER BY c.district, c.clinic_name
                OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";

            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Search", term);
            cmd.Parameters.AddWithValue("@Like", "%" + term + "%");
            cmd.Parameters.AddWithValue("@Offset", offset);
            cmd.Parameters.AddWithValue("@PageSize", pageSize);

            var clinics = new List<ClinicRow>();
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                clinics.Add(new ClinicRow
                {
                    ClinicId = r.GetInt32(0),
                    ClinicName = r.GetString(1),
                    District = r.GetString(2),
                    Sector = r.GetString(3),
                    Cell = r.GetString(4),
                    Village = r.GetString(5),
                    VetCount = r.GetInt32(6),
                    VetNames = r.IsDBNull(7) ? null : r.GetString(7)
                });
            }
            return Ok(clinics);
        }

        [HttpPost("clinics")]
        public async Task<IActionResult> CreateClinic([FromBody] ClinicInput input)
        {
            await using var conn = OpenConnection();
            if (await ClinicDuplicateExistsAsync(conn, input, 0))
                return Conflict(new { message = "A clinic with this name already exists in this district." });

            const string sql = @"
                INSERT INTO Clinics (clinic_name, district, sector, cell, village)
                OUTPUT INSERTED.clinic_ID
                VALUES (@Name, @District, @Sector, @Cell, @Village)";
            await using var cmd = new SqlCommand(sql, conn);
            AddClinicParams(cmd, input);
            int clinicId = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            _cache.Remove("clinics_cache");
            await _audit.LogAsync(CurrentUserId, null, "CLINIC_CREATED", $"Clinic:{clinicId}", ClientIp, true, input.ClinicName.Trim());
            return Ok(new { clinicId, message = "Clinic added." });
        }

        [HttpPut("clinics/{id:int}")]
        public async Task<IActionResult> UpdateClinic(int id, [FromBody] ClinicInput input)
        {
            await using var conn = OpenConnection();
            if (await ClinicDuplicateExistsAsync(conn, input, id))
                return Conflict(new { message = "A clinic with this name already exists in this district." });

            const string sql = @"
                UPDATE Clinics
                SET clinic_name = @Name, district = @District, sector = @Sector,
                    cell = @Cell, village = @Village
                WHERE clinic_ID = @ClinicId";
            await using var cmd = new SqlCommand(sql, conn);
            AddClinicParams(cmd, input);
            cmd.Parameters.AddWithValue("@ClinicId", id);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Clinic not found." });

            _cache.Remove("clinics_cache");
            await _audit.LogAsync(CurrentUserId, null, "CLINIC_UPDATED", $"Clinic:{id}", ClientIp, true, input.ClinicName.Trim());
            return Ok(new { message = "Clinic updated." });
        }

        [HttpDelete("clinics/{id:int}")]
        public async Task<IActionResult> DeleteClinic(int id)
        {
            await using var conn = OpenConnection();
            await using (var check = new SqlCommand("SELECT COUNT(*) FROM Users WHERE clinic_ID = @Id", conn))
            {
                check.Parameters.AddWithValue("@Id", id);
                if (Convert.ToInt32(await check.ExecuteScalarAsync()) > 0)
                    return BadRequest(new { message = "This clinic still has veterinarians assigned to it. Move them to another clinic first." });
            }

            await using var cmd = new SqlCommand("DELETE FROM Clinics WHERE clinic_ID = @Id", conn);
            cmd.Parameters.AddWithValue("@Id", id);
            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Clinic not found." });

            _cache.Remove("clinics_cache");
            await _audit.LogAsync(CurrentUserId, null, "CLINIC_DELETED", $"Clinic:{id}", ClientIp, true);
            return Ok(new { message = "Clinic deleted." });
        }

        // ---------- Users ----------
        [HttpGet("users")]
        public async Task<IActionResult> GetUsers(
            [FromQuery] string? filter = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            if (string.IsNullOrEmpty(filter) || !UsersModel.Filters.Contains(filter))
                filter = "All";

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            int offset = (page - 1) * pageSize;

            await using var conn = OpenConnection();

            var counts = new Dictionary<string, int>();
            await using (var cmd = new SqlCommand(@"
                SELECT COUNT(*),
                       SUM(CASE WHEN role = 'Veterinarian' AND is_verified = 0 THEN 1 ELSE 0 END),
                       SUM(CASE WHEN role = 'Farmer' THEN 1 ELSE 0 END),
                       SUM(CASE WHEN role = 'Veterinarian' THEN 1 ELSE 0 END),
                       SUM(CASE WHEN role = 'Admin' THEN 1 ELSE 0 END)
                FROM Users", conn))
            await using (var r = await cmd.ExecuteReaderAsync())
            {
                if (await r.ReadAsync())
                {
                    counts["All"] = r.GetInt32(0);
                    counts["Unverified"] = r.IsDBNull(1) ? 0 : r.GetInt32(1);
                    counts["Farmer"] = r.IsDBNull(2) ? 0 : r.GetInt32(2);
                    counts["Veterinarian"] = r.IsDBNull(3) ? 0 : r.GetInt32(3);
                    counts["Admin"] = r.IsDBNull(4) ? 0 : r.GetInt32(4);
                }
            }

            var term = (search ?? "").Trim();
            const string where = @"
                WHERE (   @Filter = 'All'
                       OR (@Filter = 'Unverified' AND u.role = 'Veterinarian' AND u.is_verified = 0)
                       OR (@Filter IN ('Farmer', 'Veterinarian', 'Admin') AND u.role = @Filter))
                  AND (@Search = '' OR u.full_name LIKE @Like OR u.email LIKE @Like)";

            await using (var countCmd = new SqlCommand($"SELECT COUNT(*) FROM Users u {where}", conn))
            {
                countCmd.Parameters.AddWithValue("@Filter", filter);
                countCmd.Parameters.AddWithValue("@Search", term);
                countCmd.Parameters.AddWithValue("@Like", "%" + term + "%");
                Response.Headers["X-Total-Count"] = Convert.ToString(await countCmd.ExecuteScalarAsync()) ?? "0";
            }

            var users = new List<UserRow>();
            const string sql = $@"
                SELECT u.user_ID, u.full_name, u.email, u.phone, u.role,
                       u.clinic_ID, c.clinic_name, u.is_verified
                FROM Users u
                LEFT JOIN Clinics c ON c.clinic_ID = u.clinic_ID
                {where}
                ORDER BY CASE WHEN u.role = 'Veterinarian' AND u.is_verified = 0 THEN 0 ELSE 1 END,
                         u.role, u.full_name
                OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";

            await using (var cmd = new SqlCommand(sql, conn))
            {
                cmd.Parameters.AddWithValue("@Filter", filter);
                cmd.Parameters.AddWithValue("@Search", term);
                cmd.Parameters.AddWithValue("@Like", "%" + term + "%");
                cmd.Parameters.AddWithValue("@Offset", offset);
                cmd.Parameters.AddWithValue("@PageSize", pageSize);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    users.Add(new UserRow
                    {
                        UserId = r.GetInt32(0),
                        FullName = r.GetString(1),
                        Email = r.GetString(2),
                        Phone = r.IsDBNull(3) ? null : r.GetString(3),
                        Role = r.GetString(4),
                        ClinicId = r.IsDBNull(5) ? null : r.GetInt32(5),
                        ClinicName = r.IsDBNull(6) ? null : r.GetString(6),
                        IsVerified = r.GetBoolean(7)
                    });
                }
            }

            return Ok(new { users, counts });
        }

        [HttpPost("users/{id:int}/verify")]
        public Task<IActionResult> VerifyVet(int id) =>
            SetVerifiedAsync(id, true, "Veterinarian verified. They now appear in the farmers' vet search.");

        [HttpPost("users/{id:int}/revoke")]
        public Task<IActionResult> RevokeVet(int id) =>
            SetVerifiedAsync(id, false, "Verification revoked. This veterinarian no longer appears in the vet search.");

        [HttpPut("users/{id:int}")]
        public async Task<IActionResult> UpdateUser(int id, [FromBody] UserInput input)
        {
            await using var conn = OpenConnection();
            string? role;
            await using (var cmd = new SqlCommand("SELECT role FROM Users WHERE user_ID = @Id", conn))
            {
                cmd.Parameters.AddWithValue("@Id", id);
                role = await cmd.ExecuteScalarAsync() as string;
            }
            if (role == null)
                return NotFound(new { message = "User not found." });

            if (role == "Veterinarian")
            {
                if (input.ClinicId == null)
                    return BadRequest(new { message = "Please select a clinic for this veterinarian." });

                await using var check = new SqlCommand("SELECT COUNT(*) FROM Clinics WHERE clinic_ID = @C", conn);
                check.Parameters.AddWithValue("@C", input.ClinicId);
                if (Convert.ToInt32(await check.ExecuteScalarAsync()) == 0)
                    return BadRequest(new { message = "Invalid clinic." });
            }

            await using var upd = new SqlCommand(@"
                UPDATE Users SET full_name = @Name, phone = @Phone, clinic_ID = @Clinic
                WHERE user_ID = @Id", conn);
            upd.Parameters.AddWithValue("@Name", input.FullName.Trim());
            upd.Parameters.AddWithValue("@Phone", DbNullIfEmpty(input.Phone));
            upd.Parameters.AddWithValue("@Clinic", role == "Veterinarian" ? input.ClinicId!.Value : DBNull.Value);
            upd.Parameters.AddWithValue("@Id", id);
            await upd.ExecuteNonQueryAsync();

            await _audit.LogAsync(CurrentUserId, null, "USER_UPDATED", $"User:{id}", ClientIp, true, input.FullName.Trim());
            return Ok(new { message = "User updated." });
        }

        [HttpDelete("users/{id:int}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            if (id == CurrentUserId)
                return BadRequest(new { message = "You cannot delete your own account." });

            await using var conn = OpenConnection();
            await using (var check = new SqlCommand(@"
                SELECT (SELECT COUNT(*) FROM Farms         WHERE farmer_ID = @Id)
                     + (SELECT COUNT(*) FROM Appointments  WHERE veterinarian_ID = @Id)
                     + (SELECT COUNT(*) FROM HealthRecords WHERE veterinarian_ID = @Id
                                                              OR reported_by_user_ID = @Id)", conn))
            {
                check.Parameters.AddWithValue("@Id", id);
                if (Convert.ToInt32(await check.ExecuteScalarAsync()) > 0)
                    return BadRequest(new { message = "This user has farms, appointments or health records and cannot be deleted." });
            }

            await using var cmd = new SqlCommand("DELETE FROM Users WHERE user_ID = @Id", conn);
            cmd.Parameters.AddWithValue("@Id", id);
            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "User not found." });

            await _audit.LogAsync(CurrentUserId, null, "USER_DELETED", $"User:{id}", ClientIp, true);
            return Ok(new { message = "User deleted." });
        }

        [HttpGet("audit-logs")]
        public async Task<IActionResult> GetAuditLogs(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25,
            [FromQuery] string? action = null,
            [FromQuery] string? search = null)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 5, 100);
            int offset = (page - 1) * pageSize;

            await using var conn = OpenConnection();
            var act = (action ?? "").Trim();
            var term = (search ?? "").Trim();

            const string where = @"
                WHERE (@Action = '' OR action = @Action)
                  AND (@Search = '' OR user_email LIKE @Like OR action LIKE @Like OR entity LIKE @Like OR details LIKE @Like)";

            int totalCount;
            await using (var countCmd = new SqlCommand($"SELECT COUNT(*) FROM dbo.AuditLogs {where}", conn))
            {
                countCmd.Parameters.AddWithValue("@Action", act);
                countCmd.Parameters.AddWithValue("@Search", term);
                countCmd.Parameters.AddWithValue("@Like", "%" + term + "%");
                totalCount = Convert.ToInt32(await countCmd.ExecuteScalarAsync());
            }

            const string sql = $@"
                SELECT audit_ID, user_ID, user_email, action, entity, ip_address, success, details, created_at
                FROM dbo.AuditLogs
                {where}
                ORDER BY created_at DESC, audit_ID DESC
                OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";

            var items = new List<AuditLogRow>();
            await using (var cmd = new SqlCommand(sql, conn))
            {
                cmd.Parameters.AddWithValue("@Action", act);
                cmd.Parameters.AddWithValue("@Search", term);
                cmd.Parameters.AddWithValue("@Like", "%" + term + "%");
                cmd.Parameters.AddWithValue("@Offset", offset);
                cmd.Parameters.AddWithValue("@PageSize", pageSize);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    items.Add(new AuditLogRow
                    {
                        AuditId = r.GetInt32(0),
                        UserId = r.IsDBNull(1) ? null : r.GetInt32(1),
                        UserEmail = r.IsDBNull(2) ? null : r.GetString(2),
                        Action = r.GetString(3),
                        Entity = r.IsDBNull(4) ? null : r.GetString(4),
                        IpAddress = r.IsDBNull(5) ? null : r.GetString(5),
                        Success = r.GetBoolean(6),
                        Details = r.IsDBNull(7) ? null : r.GetString(7),
                        CreatedAt = r.GetDateTime(8)
                    });
                }
            }

            return Ok(new { items, totalCount, page, pageSize });
        }

        private async Task<IActionResult> SetVerifiedAsync(int id, bool verified, string okMessage)
        {
            await using var conn = OpenConnection();
            await using var cmd = new SqlCommand(
                "UPDATE Users SET is_verified = @V WHERE user_ID = @Id AND role = 'Veterinarian'", conn);
            cmd.Parameters.AddWithValue("@V", verified);
            cmd.Parameters.AddWithValue("@Id", id);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Veterinarian not found." });

            await _audit.LogAsync(CurrentUserId, null, verified ? "VET_VERIFIED" : "VET_REVOKED", $"User:{id}", ClientIp, true);
            return Ok(new { message = okMessage });
        }

        private static void AddClinicParams(SqlCommand cmd, ClinicInput input)
        {
            cmd.Parameters.AddWithValue("@Name", input.ClinicName.Trim());
            cmd.Parameters.AddWithValue("@District", input.District.Trim());
            cmd.Parameters.AddWithValue("@Sector", input.Sector.Trim());
            cmd.Parameters.AddWithValue("@Cell", input.Cell.Trim());
            cmd.Parameters.AddWithValue("@Village", input.Village.Trim());
        }

        private static async Task<bool> ClinicDuplicateExistsAsync(SqlConnection conn, ClinicInput input, int id)
        {
            await using var cmd = new SqlCommand(@"
                SELECT COUNT(*) FROM Clinics
                WHERE clinic_name = @Name AND district = @District AND clinic_ID <> @Id", conn);
            cmd.Parameters.AddWithValue("@Name", input.ClinicName.Trim());
            cmd.Parameters.AddWithValue("@District", input.District.Trim());
            cmd.Parameters.AddWithValue("@Id", id);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync()) > 0;
        }
    }
}
