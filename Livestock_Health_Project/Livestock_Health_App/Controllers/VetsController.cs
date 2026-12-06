using System.Data;
using System.Data.SqlClient;
using Livestock_Health_App.Pages.Vets;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Farmer")]
    [Route("api/[controller]")]
    public class VetsController : ApiControllerBase
    {
        private readonly AuditService _audit;

        public VetsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet]
        public async Task<IActionResult> GetVets([FromQuery] string? district, [FromQuery] string? sector)
        {
            await using var conn = OpenConnection();

            var districtOptions = new List<string>();
            await using (var cmd = new SqlCommand(@"
                SELECT DISTINCT c.district
                FROM Clinics c
                JOIN Users u ON u.clinic_ID = c.clinic_ID
                WHERE u.role = 'Veterinarian' AND u.is_verified = 1
                ORDER BY c.district", conn))
            await using (var r = await cmd.ExecuteReaderAsync())
            {
                while (await r.ReadAsync()) districtOptions.Add(r.GetString(0));
            }

            var sectorOptions = new List<string>();
            if (!string.IsNullOrEmpty(district))
            {
                await using var cmd = new SqlCommand(@"
                    SELECT DISTINCT c.sector
                    FROM Clinics c
                    JOIN Users u ON u.clinic_ID = c.clinic_ID
                    WHERE u.role = 'Veterinarian' AND u.is_verified = 1 AND c.district = @District
                    ORDER BY c.sector", conn);
                cmd.Parameters.AddWithValue("@District", district);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync()) sectorOptions.Add(r.GetString(0));
            }

            var vets = new List<VetRow>();
            await using (var cmd = new SqlCommand(@"
                SELECT u.user_ID, u.full_name, u.email, u.phone,
                       c.clinic_name, c.district, c.sector, c.cell, c.village
                FROM Users u
                JOIN Clinics c ON c.clinic_ID = u.clinic_ID
                WHERE u.role = 'Veterinarian' AND u.is_verified = 1
                  AND (@District = '' OR c.district = @District)
                  AND (@Sector = '' OR c.sector = @Sector)
                ORDER BY c.district, c.sector, u.full_name", conn))
            {
                cmd.Parameters.AddWithValue("@District", district ?? "");
                cmd.Parameters.AddWithValue("@Sector", sector ?? "");
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    vets.Add(new VetRow
                    {
                        VetId = r.GetInt32(0),
                        FullName = r.GetString(1),
                        Email = r.GetString(2),
                        Phone = r.IsDBNull(3) ? null : r.GetString(3),
                        ClinicName = r.GetString(4),
                        District = r.GetString(5),
                        Sector = r.GetString(6),
                        Cell = r.GetString(7),
                        Village = r.GetString(8)
                    });
                }
            }

            return Ok(new { vets, districtOptions, sectorOptions });
        }

        [HttpPost("{vetId:int}/appointments")]
        public async Task<IActionResult> RequestAppointment(int vetId, [FromBody] AppointmentInput input)
        {
            if (!input.AppointmentDate.HasValue)
                return BadRequest(new { message = "Please choose an appointment date and time." });

            var dt = input.AppointmentDate.Value;
            if (dt <= DateTime.Now)
                return BadRequest(new { message = "The appointment must be in the future." });
            if (dt > DateTime.Now.AddMonths(12))
                return BadRequest(new { message = "Appointments cannot be booked more than 12 months ahead." });

            await using var conn = OpenConnection();
            await using var transaction = (SqlTransaction)await conn.BeginTransactionAsync(IsolationLevel.Serializable);

            await using (var vetCheck = new SqlCommand(@"
                SELECT COUNT(*) FROM Users
                WHERE user_ID = @Id AND role = 'Veterinarian'
                  AND is_verified = 1 AND clinic_ID IS NOT NULL", conn, transaction))
            {
                vetCheck.Parameters.AddWithValue("@Id", vetId);
                if (Convert.ToInt32(await vetCheck.ExecuteScalarAsync()) == 0)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = "This veterinarian is unavailable for appointment requests." });
                }
            }

            await using (var animalCheck = new SqlCommand(@"
                SELECT COUNT(*) FROM Animals a
                JOIN Farms f ON f.farm_ID = a.farm_ID
                WHERE a.animal_ID = @Animal AND f.farmer_ID = @User", conn, transaction))
            {
                animalCheck.Parameters.AddWithValue("@Animal", input.AnimalId);
                animalCheck.Parameters.AddWithValue("@User", CurrentUserId);
                if (Convert.ToInt32(await animalCheck.ExecuteScalarAsync()) == 0)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { message = "Invalid animal." });
                }
            }

            await using (var duplicateCheck = new SqlCommand(@"
                SELECT COUNT(*) FROM Appointments
                WHERE animal_ID = @Animal AND veterinarian_ID = @Vet AND status = 'Pending'",
                conn, transaction))
            {
                duplicateCheck.Parameters.AddWithValue("@Animal", input.AnimalId);
                duplicateCheck.Parameters.AddWithValue("@Vet", vetId);
                if (Convert.ToInt32(await duplicateCheck.ExecuteScalarAsync()) > 0)
                {
                    await transaction.RollbackAsync();
                    return Conflict(new
                    {
                        message = "You already have a pending request for this animal with this veterinarian."
                    });
                }
            }

            await using (var slotCheck = new SqlCommand(@"
                SELECT COUNT(*) FROM Appointments
                WHERE veterinarian_ID = @Vet
                  AND appointment_date < DATEADD(MINUTE, @Duration, @Date)
                  AND DATEADD(MINUTE, appointment_duration_minutes, appointment_date) > @Date
                  AND status IN ('Pending', 'Accepted')", conn, transaction))
            {
                slotCheck.Parameters.AddWithValue("@Vet", vetId);
                slotCheck.Parameters.AddWithValue("@Date", dt);
                slotCheck.Parameters.AddWithValue("@Duration", input.DurationMinutes);
                if (Convert.ToInt32(await slotCheck.ExecuteScalarAsync()) > 0)
                {
                    await transaction.RollbackAsync();
                    return Conflict(new
                    {
                        message = "This appointment overlaps another reservation. Choose a different time."
                    });
                }
            }

            const string sql = @"
                INSERT INTO Appointments
                    (animal_ID, veterinarian_ID, appointment_date, appointment_duration_minutes, status, detail)
                OUTPUT INSERTED.appointment_ID
                VALUES (@Animal, @Vet, @Date, @Duration, 'Pending', @Detail)";
            await using var cmd = new SqlCommand(sql, conn, transaction);
            cmd.Parameters.AddWithValue("@Animal", input.AnimalId);
            cmd.Parameters.AddWithValue("@Vet", vetId);
            cmd.Parameters.AddWithValue("@Date", dt);
            cmd.Parameters.AddWithValue("@Duration", input.DurationMinutes);
            cmd.Parameters.AddWithValue("@Detail", input.Detail.Trim());
            int appointmentId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            await transaction.CommitAsync();

            await _audit.LogAsync(CurrentUserId, null, "APPOINTMENT_REQUESTED", $"Appointment:{appointmentId}", ClientIp, true, $"Vet:{vetId}");
            return Ok(new
            {
                appointmentId,
                message = "Appointment requested. The veterinarian will accept or reject it."
            });
        }
    }
}
