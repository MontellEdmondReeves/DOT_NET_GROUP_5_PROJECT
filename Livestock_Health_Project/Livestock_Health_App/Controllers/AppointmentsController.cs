using System.Data;
using System.Data.SqlClient;
using Livestock_Health_App.Pages.Appointments;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AppointmentsIndex = Livestock_Health_App.Pages.Appointments.IndexModel;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Farmer,Veterinarian")]
    [Route("api/[controller]")]
    public class AppointmentsController : ApiControllerBase
    {
        private readonly AuditService _audit;

        public AppointmentsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        private string ScopeSql => IsVet
            ? "ap.veterinarian_ID = @UserId"
            : @"ap.animal_ID IN (SELECT a.animal_ID FROM Animals a
                                 JOIN Farms fm ON fm.farm_ID = a.farm_ID
                                 WHERE fm.farmer_ID = @UserId)";

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] string? statusFilter = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            if (string.IsNullOrEmpty(statusFilter) ||
                (statusFilter != "All" && !AppointmentsIndex.Statuses.Contains(statusFilter)))
            {
                statusFilter = IsVet ? "Pending" : "All";
            }

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            int offset = (page - 1) * pageSize;

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });

            var statusCounts = new Dictionary<string, int>();
            await using (var cmd = new SqlCommand(
                $"SELECT ap.status, COUNT(*) FROM Appointments ap WHERE {ScopeSql} GROUP BY ap.status", conn))
            {
                cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync()) statusCounts[r.GetString(0)] = r.GetInt32(1);
            }

            var appointments = new List<AppointmentItem>();
            var sql = $@"
                SELECT ap.appointment_ID, ap.appointment_date, ap.appointment_duration_minutes, ap.status, ap.detail,
                       an.animal_ID, an.tag_number, an.species,
                       farmer.full_name, farmer.phone, f.farm_name, f.district,
                       vet.full_name, vet.phone, c.clinic_name
                FROM Appointments ap
                JOIN Animals an ON an.animal_ID = ap.animal_ID
                JOIN Farms f ON f.farm_ID = an.farm_ID
                JOIN Users farmer ON farmer.user_ID = f.farmer_ID
                JOIN Users vet ON vet.user_ID = ap.veterinarian_ID
                LEFT JOIN Clinics c ON c.clinic_ID = vet.clinic_ID
                WHERE {ScopeSql}
                  AND (@Status = '' OR ap.status = @Status)
                ORDER BY CASE ap.status WHEN 'Pending' THEN 0 WHEN 'Accepted' THEN 1 ELSE 2 END,
                         CASE WHEN ap.status IN ('Pending', 'Accepted') THEN ap.appointment_date END ASC,
                         ap.appointment_date DESC
                OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";

            await using (var cmd = new SqlCommand(sql, conn))
            {
                cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                cmd.Parameters.AddWithValue("@Status", statusFilter == "All" ? "" : statusFilter);
                cmd.Parameters.AddWithValue("@Offset", offset);
                cmd.Parameters.AddWithValue("@PageSize", pageSize);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    appointments.Add(new AppointmentItem
                    {
                        Id = r.GetInt32(0),
                        Date = r.GetDateTime(1),
                        DurationMinutes = r.GetInt32(2),
                        Status = r.GetString(3),
                        Detail = r.IsDBNull(4) ? null : r.GetString(4),
                        AnimalId = r.GetInt32(5),
                        TagNumber = r.GetString(6),
                        Species = r.GetString(7),
                        FarmerName = r.GetString(8),
                        FarmerPhone = r.IsDBNull(9) ? null : r.GetString(9),
                        FarmName = r.GetString(10),
                        District = r.GetString(11),
                        VetName = r.GetString(12),
                        VetPhone = r.IsDBNull(13) ? null : r.GetString(13),
                        ClinicName = r.IsDBNull(14) ? null : r.GetString(14)
                    });
                }
            }

            return Ok(new { appointments, statusCounts, totalCount = statusCounts.Values.Sum() });
        }

        [HttpPost("{id:int}/cancel")]
        [Authorize(Roles = "Farmer")]
        public Task<IActionResult> Cancel(int id) =>
            ChangeStatusAsync(id, "Cancelled", "Pending",
                "Appointment cancelled.",
                "Only pending requests or future accepted appointments can be cancelled.",
                allowAcceptedCancellation: true);

        [HttpPost("{id:int}/accept")]
        [Authorize(Roles = "Veterinarian")]
        public Task<IActionResult> Accept(int id) =>
            ChangeStatusAsync(id, "Accepted", "Pending",
                "Appointment accepted.",
                "Could not accept: it was already handled, or its date has passed.",
                futureOnly: true, preventScheduleConflict: true);

        [HttpPost("{id:int}/reject")]
        [Authorize(Roles = "Veterinarian")]
        public Task<IActionResult> Reject(int id) =>
            ChangeStatusAsync(id, "Rejected", "Pending",
                "Appointment rejected.",
                "This appointment was already handled.");

        [HttpPost("{id:int}/complete")]
        [Authorize(Roles = "Veterinarian")]
        public Task<IActionResult> Complete(int id) =>
            ChangeStatusAsync(id, "Completed", "Accepted",
                "Appointment marked as completed.",
                "Only accepted appointments can be completed.");

        private async Task<IActionResult> ChangeStatusAsync(
            int id, string newStatus, string requiredStatus,
            string okMessage, string failMessage,
            bool futureOnly = false, bool preventScheduleConflict = false, bool allowAcceptedCancellation = false)
        {
            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            await using var transaction = (SqlTransaction)await conn.BeginTransactionAsync(IsolationLevel.Serializable);

            if (preventScheduleConflict)
            {
                await using var conflict = new SqlCommand(@"
                    SELECT COUNT(*) FROM Appointments currentAp
                    WHERE currentAp.appointment_ID = @Id
                      AND currentAp.veterinarian_ID = @UserId
                      AND EXISTS (
                          SELECT 1 FROM Appointments otherAp
                          WHERE otherAp.veterinarian_ID = currentAp.veterinarian_ID
                            AND currentAp.appointment_date < DATEADD(MINUTE, otherAp.appointment_duration_minutes, otherAp.appointment_date)
                            AND DATEADD(MINUTE, currentAp.appointment_duration_minutes, currentAp.appointment_date) > otherAp.appointment_date
                            AND otherAp.appointment_ID <> currentAp.appointment_ID
                            AND otherAp.status IN ('Pending', 'Accepted'))", conn, transaction);
                conflict.Parameters.AddWithValue("@Id", id);
                conflict.Parameters.AddWithValue("@UserId", CurrentUserId);
                if (Convert.ToInt32(await conflict.ExecuteScalarAsync()) > 0)
                {
                    await transaction.RollbackAsync();
                    return Conflict(new
                    {
                        message = "This time slot is already reserved. The appointment could not be accepted."
                    });
                }
            }

            var sql = $@"
                UPDATE ap SET ap.status = @New
                FROM Appointments ap
                WHERE ap.appointment_ID = @Id
                  AND {ScopeSql}
                  AND (ap.status = @Required
                       OR (@AllowAcceptedCancellation = 1 AND ap.status = 'Accepted'
                           AND ap.appointment_date >= GETDATE()))"
                + (futureOnly ? " AND ap.appointment_date >= GETDATE()" : "");

            await using var cmd = new SqlCommand(sql, conn, transaction);
            cmd.Parameters.AddWithValue("@New", newStatus);
            cmd.Parameters.AddWithValue("@Required", requiredStatus);
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            cmd.Parameters.AddWithValue("@AllowAcceptedCancellation", allowAcceptedCancellation);

            if (await cmd.ExecuteNonQueryAsync() == 0)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { message = failMessage });
            }

            await transaction.CommitAsync();
            await _audit.LogAsync(CurrentUserId, null, $"APPOINTMENT_{newStatus.ToUpperInvariant()}", $"Appointment:{id}", ClientIp, true);
            return Ok(new { message = okMessage });
        }
    }
}
