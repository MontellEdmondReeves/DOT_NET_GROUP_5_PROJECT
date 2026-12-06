using System.Data.SqlClient;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace Livestock_Health_App.Controllers
{
    [ApiController]
    public abstract class ApiControllerBase : ControllerBase
    {
        protected readonly string ConnString;

        protected ApiControllerBase(IConfiguration config)
        {
            ConnString = config.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("Missing connection string.");
        }

        protected int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        protected string CurrentUserRole => User.FindFirstValue(ClaimTypes.Role) ?? "";
        protected bool IsFarmer => User.IsInRole("Farmer");
        protected bool IsVet => User.IsInRole("Veterinarian");
        protected bool IsAdmin => User.IsInRole("Admin");

        protected SqlConnection OpenConnection()
        {
            var conn = new SqlConnection(ConnString);
            conn.Open();
            return conn;
        }

        protected async Task<SqlConnection> OpenConnectionAsync()
        {
            var conn = new SqlConnection(ConnString);
            await conn.OpenAsync();
            return conn;
        }

        protected async Task<bool> IsVerifiedVetAsync(SqlConnection conn)
        {
            if (!IsVet) return true;
            await using var cmd = new SqlCommand(
                "SELECT is_verified FROM Users WHERE user_ID = @Id AND role = 'Veterinarian'", conn);
            cmd.Parameters.AddWithValue("@Id", CurrentUserId);
            return Convert.ToBoolean(await cmd.ExecuteScalarAsync() ?? false);
        }

        protected static object DbNullIfEmpty(string? value) =>
            string.IsNullOrWhiteSpace(value) ? DBNull.Value : value.Trim();
    }
}
