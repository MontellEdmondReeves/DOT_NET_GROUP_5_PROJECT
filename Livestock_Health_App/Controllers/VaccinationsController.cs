using System.Data.SqlClient;
using Livestock_Health_App.Pages.Vaccinations;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Farmer,Veterinarian")]
    [Route("api/[controller]")]
    public class VaccinationsController : ApiControllerBase
    {
        private const string VetAnimalAccess = @"
            (EXISTS (SELECT 1 FROM HealthRecords h
                     WHERE h.animal_ID = {0} AND h.veterinarian_ID = @UserId)
             OR EXISTS (SELECT 1 FROM Appointments p
                        WHERE p.animal_ID = {0} AND p.veterinarian_ID = @UserId
                          AND p.status IN ('Accepted', 'Completed')))";

        private readonly AuditService _audit;

        public VaccinationsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] string? tab = null,
            [FromQuery] string? species = null,
            [FromQuery] string? search = null)
        {
            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            var sql = @"
                SELECT vc.vaccination_ID, an.animal_ID, an.tag_number, an.species,
                       f.farm_name, u.full_name, vc.vaccine_name, vc.vaccination_date, vc.next_due_date,
                       CASE WHEN vc.vaccination_date = (SELECT MAX(v2.vaccination_date) FROM Vaccinations v2
                           WHERE v2.animal_ID = vc.animal_ID AND v2.vaccine_name = vc.vaccine_name) THEN 1 ELSE 0 END
                FROM Vaccinations vc
                JOIN Animals an ON an.animal_ID = vc.animal_ID
                JOIN Farms f ON f.farm_ID = an.farm_ID
                LEFT JOIN Users u ON u.user_ID = f.farmer_ID
                WHERE (@Species = '' OR an.species = @Species)
                  AND (@Search = '' OR an.tag_number LIKE @SearchLike OR vc.vaccine_name LIKE @SearchLike)
                  AND ((@IsVet = 0 AND f.farmer_ID = @UserId)
                       OR (@IsVet = 1 AND " + string.Format(VetAnimalAccess, "an.animal_ID") + @"))
                ORDER BY vc.vaccination_date DESC";

            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Species", species ?? "");
            cmd.Parameters.AddWithValue("@Search", search ?? "");
            cmd.Parameters.AddWithValue("@SearchLike", "%" + (search ?? "") + "%");
            cmd.Parameters.AddWithValue("@IsVet", IsVet);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);

            var allRows = new List<VaccRow>();
            await using (var r = await cmd.ExecuteReaderAsync())
            {
                while (await r.ReadAsync())
                {
                    allRows.Add(new VaccRow
                    {
                        Id = r.GetInt32(0),
                        AnimalId = r.GetInt32(1),
                        TagNumber = r.GetString(2),
                        Species = r.GetString(3),
                        FarmName = r.GetString(4),
                        OwnerName = r.IsDBNull(5) ? "" : r.GetString(5),
                        VaccineName = r.GetString(6),
                        VaccinationDate = r.GetDateTime(7),
                        NextDueDate = r.IsDBNull(8) ? null : r.GetDateTime(8),
                        IsLatest = Convert.ToBoolean(r.GetInt32(9))
                    });
                }
            }

            var counts = new Dictionary<string, int>();
            foreach (var row in allRows)
                counts[row.Status] = counts.GetValueOrDefault(row.Status) + 1;
            counts["all"] = allRows.Count(r => r.IsLatest);
            counts["history"] = allRows.Count(r => !r.IsLatest);

            IEnumerable<VaccRow> filtered = tab switch
            {
                "attention" => allRows.Where(r => r.Status is "overdue" or "soon"),
                "overdue" or "soon" or "ok" or "completed" or "history" => allRows.Where(r => r.Status == tab),
                "all" => allRows.Where(r => r.IsLatest),
                _ => allRows
            };

            return Ok(new { rows = filtered.ToList(), counts });
        }

        [HttpPost]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> Create([FromBody] VaccInput input)
        {
            string tag = (input.TagNumber ?? "").Trim();
            if (tag == "")
                return BadRequest(new { message = "Please enter the animal's tag number." });
            var err = ValidateDates(input);
            if (err != null) return BadRequest(new { message = err });

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            int animalId;
            await using (var find = new SqlCommand(@"
                SELECT a.animal_ID FROM Animals a
                WHERE a.tag_number = @Tag AND " + string.Format(VetAnimalAccess, "a.animal_ID"), conn))
            {
                find.Parameters.AddWithValue("@Tag", tag);
                find.Parameters.AddWithValue("@UserId", CurrentUserId);
                var result = await find.ExecuteScalarAsync();
                if (result == null)
                    return NotFound(new { message = "No animal with this tag number was found." });
                animalId = Convert.ToInt32(result);
            }

            await using (var dup = new SqlCommand(@"
                SELECT COUNT(*) FROM Vaccinations
                WHERE animal_ID = @A AND vaccine_name = @V AND vaccination_date = @D", conn))
            {
                dup.Parameters.AddWithValue("@A", animalId);
                dup.Parameters.AddWithValue("@V", input.VaccineName.Trim());
                dup.Parameters.AddWithValue("@D", input.VaccinationDate!.Value.Date);
                if (Convert.ToInt32(await dup.ExecuteScalarAsync()) > 0)
                    return Conflict(new { message = "This vaccine is already registered for this animal on that date." });
            }

            const string sql = @"
                INSERT INTO Vaccinations (animal_ID, vaccine_name, vaccination_date, next_due_date)
                OUTPUT INSERTED.vaccination_ID
                VALUES (@A, @V, @D, @N)";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@A", animalId);
            cmd.Parameters.AddWithValue("@V", input.VaccineName.Trim());
            cmd.Parameters.AddWithValue("@D", input.VaccinationDate!.Value.Date);
            cmd.Parameters.AddWithValue("@N", (object?)input.NextDueDate?.Date ?? DBNull.Value);
            int id = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_CREATED", $"Vaccination:{id}", ClientIp, true, tag);
            return Ok(new { vaccinationId = id, message = "Vaccination registered." });
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> Update(int id, [FromBody] VaccInput input)
        {
            var err = ValidateDates(input);
            if (err != null) return BadRequest(new { message = err });

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            var sql = @"
                UPDATE Vaccinations
                SET vaccine_name = @V, vaccination_date = @D, next_due_date = @N
                WHERE vaccination_ID = @Id AND EXISTS (
                    SELECT 1 FROM Animals a
                    WHERE a.animal_ID = Vaccinations.animal_ID AND " + string.Format(VetAnimalAccess, "a.animal_ID") + ")";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@V", input.VaccineName.Trim());
            cmd.Parameters.AddWithValue("@D", input.VaccinationDate!.Value.Date);
            cmd.Parameters.AddWithValue("@N", (object?)input.NextDueDate?.Date ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            cmd.Parameters.AddWithValue("@Id", id);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Vaccination not found, or you do not have access to this animal." });

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_UPDATED", $"Vaccination:{id}", ClientIp, true);
            return Ok(new { message = "Vaccination updated." });
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> Delete(int id)
        {
            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            await using var cmd = new SqlCommand(@"
                DELETE FROM Vaccinations
                WHERE vaccination_ID = @Id AND EXISTS (
                    SELECT 1 FROM Animals a
                    WHERE a.animal_ID = Vaccinations.animal_ID AND " + string.Format(VetAnimalAccess, "a.animal_ID") + ")", conn);
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Vaccination not found, or you do not have access to this animal." });

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_DELETED", $"Vaccination:{id}", ClientIp, true);
            return Ok(new { message = "Vaccination deleted." });
        }

        private static string? ValidateDates(VaccInput input)
        {
            if (!input.VaccinationDate.HasValue)
                return "Please enter the vaccination date.";
            var given = input.VaccinationDate.Value.Date;
            if (given > DateTime.Today)
                return "The date given cannot be in the future.";
            if (given < new DateTime(1990, 1, 1))
                return "Please enter a realistic vaccination date.";
            if (input.NextDueDate.HasValue)
            {
                var next = input.NextDueDate.Value.Date;
                if (next <= given)
                    return "The next due date must be after the date given.";
                if (next > given.AddYears(5))
                    return "The next due date cannot be more than 5 years after the vaccination date.";
            }
            return null;
        }
    }
}
