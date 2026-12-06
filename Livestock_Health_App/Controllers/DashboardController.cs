using System.Data.SqlClient;
using Livestock_Health_App.Pages;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Livestock_Health_App.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    public class DashboardController : ApiControllerBase
    {
        private const string DueFilter = @"
            vc.next_due_date IS NOT NULL
            AND vc.next_due_date <= DATEADD(day, 14, CAST(GETDATE() AS date))
            AND NOT EXISTS (
                SELECT 1 FROM Vaccinations v2
                WHERE v2.animal_ID = vc.animal_ID
                  AND v2.vaccine_name = vc.vaccine_name
                  AND v2.vaccination_date > vc.vaccination_date)";

        public DashboardController(IConfiguration config) : base(config) { }

        [HttpGet]
        public async Task<IActionResult> Get()
        {
            await using var conn = await OpenConnectionAsync();
            var fullName = User.Identity?.Name ?? "";

            return CurrentUserRole switch
            {
                "Farmer" => Ok(await LoadFarmerAsync(conn, fullName)),
                "Veterinarian" => Ok(await LoadVetAsync(conn, fullName)),
                "Admin" => Ok(await LoadAdminAsync(conn, fullName)),
                _ => Forbid()
            };
        }

        private async Task<object> LoadFarmerAsync(SqlConnection conn, string fullName)
        {
            int farmCount = await ScalarAsync(conn, "SELECT COUNT(*) FROM Farms WHERE farmer_ID = @UserId", CurrentUserId);
            int animalCount = await ScalarAsync(conn, @"
                SELECT COUNT(*) FROM Animals an
                JOIN Farms f ON f.farm_ID = an.farm_ID
                WHERE f.farmer_ID = @UserId", CurrentUserId);

            var appointments = await ReadAppointmentsAsync(conn, @"
                SELECT TOP 5 ap.appointment_ID, ap.appointment_date, ap.appointment_duration_minutes, ap.status,
                       an.tag_number, an.species, vet.full_name
                FROM Appointments ap
                JOIN Animals an ON an.animal_ID = ap.animal_ID
                JOIN Farms f ON f.farm_ID = an.farm_ID
                JOIN Users vet ON vet.user_ID = ap.veterinarian_ID
                WHERE f.farmer_ID = @UserId
                  AND ap.appointment_date >= GETDATE()
                  AND ap.status NOT IN ('Rejected', 'Cancelled', 'Completed')
                ORDER BY ap.appointment_date", CurrentUserId);

            var dueVaccinations = await ReadVaccinationsAsync(conn, @"
                SELECT TOP 10 an.animal_ID, an.tag_number, an.species, vc.vaccine_name, vc.next_due_date
                FROM Vaccinations vc
                JOIN Animals an ON an.animal_ID = vc.animal_ID
                JOIN Farms f ON f.farm_ID = an.farm_ID
                WHERE f.farmer_ID = @UserId AND " + DueFilter + @"
                ORDER BY vc.next_due_date", CurrentUserId);

            return new
            {
                fullName,
                role = "Farmer",
                farmCount,
                animalCount,
                appointments,
                dueVaccinations
            };
        }

        private async Task<object> LoadVetAsync(SqlConnection conn, string fullName)
        {
            bool isVerified = await IsVerifiedVetAsync(conn);
            int pendingRequests = await ScalarAsync(conn, @"
                SELECT COUNT(*) FROM Appointments
                WHERE veterinarian_ID = @UserId AND status = 'Pending'", CurrentUserId);

            var appointments = await ReadAppointmentsAsync(conn, @"
                SELECT ap.appointment_ID, ap.appointment_date, ap.appointment_duration_minutes, ap.status,
                       an.tag_number, an.species, farmer.full_name
                FROM Appointments ap
                JOIN Animals an ON an.animal_ID = ap.animal_ID
                JOIN Farms f ON f.farm_ID = an.farm_ID
                JOIN Users farmer ON farmer.user_ID = f.farmer_ID
                WHERE ap.veterinarian_ID = @UserId
                  AND CAST(ap.appointment_date AS date) = CAST(GETDATE() AS date)
                  AND ap.status NOT IN ('Rejected', 'Cancelled')
                ORDER BY ap.appointment_date", CurrentUserId);

            var dueVaccinations = await ReadVaccinationsAsync(conn, @"
                SELECT TOP 10 an.animal_ID, an.tag_number, an.species, vc.vaccine_name, vc.next_due_date
                FROM Vaccinations vc
                JOIN Animals an ON an.animal_ID = vc.animal_ID
                WHERE EXISTS (SELECT 1 FROM Appointments ap
                              WHERE ap.animal_ID = vc.animal_ID AND ap.veterinarian_ID = @UserId)
                  AND " + DueFilter + @"
                ORDER BY vc.next_due_date", CurrentUserId);

            return new
            {
                fullName,
                role = "Veterinarian",
                isVerified,
                pendingRequests,
                appointments,
                dueVaccinations
            };
        }

        private static async Task<object> LoadAdminAsync(SqlConnection conn, string fullName)
        {
            return new
            {
                fullName,
                role = "Admin",
                totalUsers = await ScalarAsync(conn, "SELECT COUNT(*) FROM Users"),
                farmerCount = await ScalarAsync(conn, "SELECT COUNT(*) FROM Users WHERE role = 'Farmer'"),
                vetCount = await ScalarAsync(conn, "SELECT COUNT(*) FROM Users WHERE role = 'Veterinarian'"),
                clinicCount = await ScalarAsync(conn, "SELECT COUNT(*) FROM Clinics"),
                totalFarms = await ScalarAsync(conn, "SELECT COUNT(*) FROM Farms"),
                totalAnimals = await ScalarAsync(conn, "SELECT COUNT(*) FROM Animals"),
                unverifiedVets = await ScalarAsync(conn, "SELECT COUNT(*) FROM Users WHERE role = 'Veterinarian' AND is_verified = 0")
            };
        }

        private static async Task<int> ScalarAsync(SqlConnection conn, string sql, int userId = 0)
        {
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@UserId", userId);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }

        private static async Task<List<AppointmentRow>> ReadAppointmentsAsync(SqlConnection conn, string sql, int userId)
        {
            var list = new List<AppointmentRow>();
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@UserId", userId);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new AppointmentRow
                {
                    Id = r.GetInt32(0),
                    Date = r.GetDateTime(1),
                    DurationMinutes = r.GetInt32(2),
                    Status = r.GetString(3),
                    TagNumber = r.GetString(4),
                    Species = r.GetString(5),
                    PersonName = r.GetString(6)
                });
            }
            return list;
        }

        private static async Task<List<VaccinationRow>> ReadVaccinationsAsync(SqlConnection conn, string sql, int userId)
        {
            var list = new List<VaccinationRow>();
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@UserId", userId);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                list.Add(new VaccinationRow
                {
                    AnimalId = r.GetInt32(0),
                    TagNumber = r.GetString(1),
                    Species = r.GetString(2),
                    VaccineName = r.GetString(3),
                    DueDate = r.GetDateTime(4)
                });
            }
            return list;
        }
    }
}
