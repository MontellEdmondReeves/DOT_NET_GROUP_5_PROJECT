using System.Data.SqlClient;

namespace Livestock_Health_App.Services
{
    public class AuditService
    {
        private readonly string _connString;

        public AuditService(IConfiguration config)
        {
            _connString = config.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("Missing connection string.");
        }

        public async Task LogAsync(
            int? userId,
            string? userEmail,
            string action,
            string? entity,
            string? ipAddress,
            bool success = true,
            string? details = null)
        {
            try
            {
                await using var conn = new SqlConnection(_connString);
                await conn.OpenAsync();
                const string sql = @"
                    INSERT INTO dbo.AuditLogs (user_ID, user_email, action, entity, ip_address, success, details)
                    VALUES (@UserId, @Email, @Action, @Entity, @Ip, @Success, @Details)";
                await using var cmd = new SqlCommand(sql, conn);
                cmd.Parameters.AddWithValue("@UserId", (object?)userId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Email", (object?)userEmail ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Action", action);
                cmd.Parameters.AddWithValue("@Entity", (object?)entity ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Ip", (object?)ipAddress ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Success", success);
                cmd.Parameters.AddWithValue("@Details", (object?)details ?? DBNull.Value);
                await cmd.ExecuteNonQueryAsync();
            }
            catch (Exception ex)
            {
                Console.WriteLine("Audit log warning: " + ex.Message);
            }
        }
    }
}
