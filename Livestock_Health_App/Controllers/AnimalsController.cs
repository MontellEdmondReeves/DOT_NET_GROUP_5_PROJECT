using System.Data.SqlClient;
using Livestock_Health_App.Pages.Animals;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using AnimalsIndex = Livestock_Health_App.Pages.Animals.IndexModel;
using AnimalDetails = Livestock_Health_App.Pages.Animals.DetailsModel;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Farmer,Veterinarian")]
    [Route("api/[controller]")]
    public class AnimalsController : ApiControllerBase
    {
        private static readonly Dictionary<string, int> MaxSpeciesAgeYears = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Cattle"] = 30,
            ["Goat"] = 22,
            ["Sheep"] = 22,
            ["Pig"] = 20,
            ["Poultry"] = 15,
        };

        private readonly AuditService _audit;

        public AnimalsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet]
        public async Task<IActionResult> GetAll(
            [FromQuery] int farmFilter = 0,
            [FromQuery] string? speciesFilter = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            int offset = (page - 1) * pageSize;

            if (!IsFarmer && string.IsNullOrWhiteSpace(search))
            {
                Response.Headers["X-Total-Count"] = "0";
                return Ok(new List<AnimalRow>());
            }

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            var animals = new List<AnimalRow>();

            if (IsFarmer)
            {
                const string countSql = @"
                    SELECT COUNT(*)
                    FROM Animals a
                    JOIN Farms f ON f.farm_ID = a.farm_ID
                    WHERE f.farmer_ID = @UserId
                      AND (@FarmFilter = 0 OR a.farm_ID = @FarmFilter)
                      AND (@SpeciesFilter = '' OR a.species = @SpeciesFilter)";
                await using (var countCmd = new SqlCommand(countSql, conn))
                {
                    countCmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                    countCmd.Parameters.AddWithValue("@FarmFilter", farmFilter);
                    countCmd.Parameters.AddWithValue("@SpeciesFilter", speciesFilter ?? string.Empty);
                    Response.Headers["X-Total-Count"] = Convert.ToString(await countCmd.ExecuteScalarAsync()) ?? "0";
                }

                const string animalSql = @"
                    SELECT a.animal_ID, a.farm_ID, f.farm_name, a.species,
                           a.tag_number, a.breed, a.sex, a.date_of_birth,
                           (SELECT COUNT(*) FROM Appointments x WHERE x.animal_ID = a.animal_ID)
                           + (SELECT COUNT(*) FROM HealthRecords x WHERE x.animal_ID = a.animal_ID)
                           + (SELECT COUNT(*) FROM Vaccinations x WHERE x.animal_ID = a.animal_ID)
                    FROM Animals a
                    JOIN Farms f ON f.farm_ID = a.farm_ID
                    WHERE f.farmer_ID = @UserId
                      AND (@FarmFilter = 0 OR a.farm_ID = @FarmFilter)
                      AND (@SpeciesFilter = '' OR a.species = @SpeciesFilter)
                    ORDER BY a.tag_number
                    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";
                await using var cmd = new SqlCommand(animalSql, conn);
                cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                cmd.Parameters.AddWithValue("@FarmFilter", farmFilter);
                cmd.Parameters.AddWithValue("@SpeciesFilter", speciesFilter ?? string.Empty);
                cmd.Parameters.AddWithValue("@Offset", offset);
                cmd.Parameters.AddWithValue("@PageSize", pageSize);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync()) animals.Add(ReadAnimal(r, veterinarian: false));
            }
            else
            {
                const string countSql = @"
                    SELECT COUNT(*)
                    FROM Animals a
                    WHERE a.tag_number LIKE @Search";
                await using (var countCmd = new SqlCommand(countSql, conn))
                {
                    countCmd.Parameters.AddWithValue("@Search", $"%{search!.Trim()}%");
                    Response.Headers["X-Total-Count"] = Convert.ToString(await countCmd.ExecuteScalarAsync()) ?? "0";
                }

                const string animalSql = @"
                    SELECT a.animal_ID, a.farm_ID, f.farm_name, a.species,
                           a.tag_number, a.breed, a.sex, a.date_of_birth, u.full_name, f.district
                    FROM Animals a
                    JOIN Farms f ON f.farm_ID = a.farm_ID
                    JOIN Users u ON u.user_ID = f.farmer_ID
                    WHERE a.tag_number LIKE @Search
                    ORDER BY a.tag_number
                    OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY";
                await using var cmd = new SqlCommand(animalSql, conn);
                cmd.Parameters.AddWithValue("@Search", $"%{search!.Trim()}%");
                cmd.Parameters.AddWithValue("@Offset", offset);
                cmd.Parameters.AddWithValue("@PageSize", pageSize);
                await using var r = await cmd.ExecuteReaderAsync();
                while (await r.ReadAsync()) animals.Add(ReadAnimal(r, veterinarian: true));
            }

            return Ok(animals);
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetDetails(int id)
        {
            await using var conn = OpenConnection();
            var animal = await LoadAnimalAsync(conn, id);
            if (animal == null)
                return NotFound(new { message = "Animal not found." });

            return Ok(new
            {
                animal,
                records = await LoadRecordsAsync(conn, id),
                vaccinations = await LoadVaccinationsAsync(conn, id),
                appointments = await LoadAppointmentsAsync(conn, id)
            });
        }

        [HttpPost]
        [Authorize(Roles = "Farmer")]
        public async Task<IActionResult> Create([FromBody] AnimalInput input)
        {
            var validationError = ValidateAnimalInput(input);
            if (validationError != null) return BadRequest(new { message = validationError });

            try
            {
                await using var conn = OpenConnection();
                if (!await FarmBelongsToUserAsync(conn, input.FarmId))
                    return BadRequest(new { message = "Invalid farm." });
                if (await TagExistsAsync(conn, input.TagNumber.Trim(), 0))
                    return Conflict(new { message = "This tag number is already registered." });

                const string sql = @"
                    INSERT INTO Animals (farm_ID, species, tag_number, breed, sex, date_of_birth)
                    OUTPUT INSERTED.animal_ID
                    VALUES (@FarmId, @Species, @Tag, @Breed, @Sex, @Dob)";
                await using var cmd = new SqlCommand(sql, conn);
                AddAnimalParams(cmd, input);
                int animalId = Convert.ToInt32(await cmd.ExecuteScalarAsync());

                await _audit.LogAsync(CurrentUserId, null, "ANIMAL_CREATED", $"Animal:{animalId}", ClientIp, true, input.TagNumber.Trim());
                return Ok(new { animalId, message = "Animal registered." });
            }
            catch (SqlException ex) when (ex.Number == 2627 || ex.Number == 2601)
            {
                return Conflict(new { message = "This tag number is already registered." });
            }
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = "Farmer")]
        public async Task<IActionResult> Update(int id, [FromBody] AnimalInput input)
        {
            var validationError = ValidateAnimalInput(input);
            if (validationError != null) return BadRequest(new { message = validationError });

            try
            {
                await using var conn = OpenConnection();
                if (!await FarmBelongsToUserAsync(conn, input.FarmId))
                    return BadRequest(new { message = "Invalid farm." });
                if (await TagExistsAsync(conn, input.TagNumber.Trim(), id))
                    return Conflict(new { message = "This tag number is already registered." });

                const string sql = @"
                    UPDATE a
                    SET a.farm_ID = @FarmId, a.species = @Species, a.tag_number = @Tag,
                        a.breed = @Breed, a.sex = @Sex, a.date_of_birth = @Dob
                    FROM Animals a
                    JOIN Farms f ON f.farm_ID = a.farm_ID
                    WHERE a.animal_ID = @AnimalId AND f.farmer_ID = @UserId";
                await using var cmd = new SqlCommand(sql, conn);
                AddAnimalParams(cmd, input);
                cmd.Parameters.AddWithValue("@AnimalId", id);
                cmd.Parameters.AddWithValue("@UserId", CurrentUserId);

                if (await cmd.ExecuteNonQueryAsync() == 0)
                    return NotFound(new { message = "Animal not found." });

                await _audit.LogAsync(CurrentUserId, null, "ANIMAL_UPDATED", $"Animal:{id}", ClientIp, true, input.TagNumber.Trim());
                return Ok(new { message = "Animal updated." });
            }
            catch (SqlException ex) when (ex.Number == 2627 || ex.Number == 2601)
            {
                return Conflict(new { message = "This tag number is already registered." });
            }
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = "Farmer")]
        public async Task<IActionResult> Delete(int id)
        {
            await using var conn = OpenConnection();
            const string checkSql = @"
                SELECT (SELECT COUNT(*) FROM Appointments  WHERE animal_ID = a.animal_ID)
                     + (SELECT COUNT(*) FROM HealthRecords WHERE animal_ID = a.animal_ID)
                     + (SELECT COUNT(*) FROM Vaccinations  WHERE animal_ID = a.animal_ID)
                FROM Animals a
                JOIN Farms f ON f.farm_ID = a.farm_ID
                WHERE a.animal_ID = @AnimalId AND f.farmer_ID = @UserId";

            object? result;
            await using (var checkCmd = new SqlCommand(checkSql, conn))
            {
                checkCmd.Parameters.AddWithValue("@AnimalId", id);
                checkCmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                result = await checkCmd.ExecuteScalarAsync();
            }

            if (result == null)
                return NotFound(new { message = "Animal not found." });
            if (Convert.ToInt32(result) > 0)
                return BadRequest(new { message = "This animal has health records, vaccinations or appointments and cannot be deleted." });

            await using var cmd = new SqlCommand("DELETE FROM Animals WHERE animal_ID = @AnimalId", conn);
            cmd.Parameters.AddWithValue("@AnimalId", id);
            await cmd.ExecuteNonQueryAsync();

            await _audit.LogAsync(CurrentUserId, null, "ANIMAL_DELETED", $"Animal:{id}", ClientIp, true);
            return Ok(new { message = "Animal deleted." });
        }

        [HttpPost("{id:int}/records")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> AddRecord(int id, [FromBody] RecordInput input)
        {
            await using var conn = OpenConnection();
            if (!await AnimalAccessibleByVetAsync(conn, id))
                return NotFound(new { message = "Animal not found or not accessible." });

            const string sql = @"
                INSERT INTO HealthRecords
                    (animal_ID, veterinarian_ID, diagnosis, treatment, reported_by_user_ID, case_status, description)
                OUTPUT INSERTED.record_ID
                VALUES (@Animal, @Vet, @Diagnosis, @Treatment, @Vet, @Status, @Description)";
            await using var cmd = new SqlCommand(sql, conn);
            AddRecordParams(cmd, id, input);
            int recordId = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            await _audit.LogAsync(CurrentUserId, null, "HEALTH_RECORD_CREATED", $"Record:{recordId}", ClientIp, true, $"Animal:{id}");
            return Ok(new { recordId, message = "Health record added." });
        }

        [HttpPut("{id:int}/records/{recordId:int}")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> UpdateRecord(int id, int recordId, [FromBody] RecordInput input)
        {
            await using var conn = OpenConnection();
            if (!await AnimalAccessibleByVetAsync(conn, id))
                return NotFound(new { message = "Animal not found or not accessible." });

            const string sql = @"
                UPDATE HealthRecords
                SET diagnosis = @Diagnosis, treatment = @Treatment,
                    case_status = @Status, description = @Description
                WHERE record_ID = @RecordId AND animal_ID = @Animal AND veterinarian_ID = @Vet";
            await using var cmd = new SqlCommand(sql, conn);
            AddRecordParams(cmd, id, input);
            cmd.Parameters.AddWithValue("@RecordId", recordId);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Record not found, or it was created by another veterinarian." });

            await _audit.LogAsync(CurrentUserId, null, "HEALTH_RECORD_UPDATED", $"Record:{recordId}", ClientIp, true, $"Animal:{id}");
            return Ok(new { message = "Health record updated." });
        }

        [HttpPost("{id:int}/vaccinations")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> AddVaccination(int id, [FromBody] VaccinationInput input)
        {
            var err = ValidateVaccinationInput(input);
            if (err != null) return BadRequest(new { message = err });

            await using var conn = OpenConnection();
            if (!await AnimalAccessibleByVetAsync(conn, id))
                return NotFound(new { message = "Animal not found or not accessible." });

            const string sql = @"
                INSERT INTO Vaccinations (animal_ID, vaccine_name, vaccination_date, next_due_date)
                OUTPUT INSERTED.vaccination_ID
                VALUES (@Animal, @Vaccine, @Date, @Next)";
            await using var cmd = new SqlCommand(sql, conn);
            AddVaccinationParams(cmd, id, input);
            int vaccinationId = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_CREATED", $"Vaccination:{vaccinationId}", ClientIp, true, $"Animal:{id}");
            return Ok(new { vaccinationId, message = "Vaccination registered." });
        }

        [HttpPut("{id:int}/vaccinations/{vaccinationId:int}")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> UpdateVaccination(int id, int vaccinationId, [FromBody] VaccinationInput input)
        {
            var err = ValidateVaccinationInput(input);
            if (err != null) return BadRequest(new { message = err });

            await using var conn = OpenConnection();
            if (!await AnimalAccessibleByVetAsync(conn, id))
                return NotFound(new { message = "Animal not found or not accessible." });

            const string sql = @"
                UPDATE Vaccinations
                SET vaccine_name = @Vaccine, vaccination_date = @Date, next_due_date = @Next
                WHERE vaccination_ID = @VaccId AND animal_ID = @Animal";
            await using var cmd = new SqlCommand(sql, conn);
            AddVaccinationParams(cmd, id, input);
            cmd.Parameters.AddWithValue("@VaccId", vaccinationId);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Vaccination not found." });

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_UPDATED", $"Vaccination:{vaccinationId}", ClientIp, true);
            return Ok(new { message = "Vaccination updated." });
        }

        [HttpDelete("{id:int}/vaccinations/{vaccinationId:int}")]
        [Authorize(Roles = "Veterinarian")]
        public async Task<IActionResult> DeleteVaccination(int id, int vaccinationId)
        {
            await using var conn = OpenConnection();
            if (!await AnimalAccessibleByVetAsync(conn, id))
                return NotFound(new { message = "Animal not found, or you do not have access to it." });

            await using var cmd = new SqlCommand(
                "DELETE FROM Vaccinations WHERE vaccination_ID = @V AND animal_ID = @A", conn);
            cmd.Parameters.AddWithValue("@V", vaccinationId);
            cmd.Parameters.AddWithValue("@A", id);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Vaccination not found." });

            await _audit.LogAsync(CurrentUserId, null, "VACCINATION_DELETED", $"Vaccination:{vaccinationId}", ClientIp, true);
            return Ok(new { message = "Vaccination deleted." });
        }

        // ---------- Helpers ----------
        private static string? ValidateAnimalInput(AnimalInput input)
        {
            if (!AnimalsIndex.SpeciesList.Contains(input.Species))
                return "Invalid species.";
            if (!string.IsNullOrEmpty(input.Sex) && !AnimalsIndex.SexList.Contains(input.Sex))
                return "Invalid sex.";
            if (input.DateOfBirth.HasValue)
            {
                var dob = input.DateOfBirth.Value.Date;
                if (dob > DateTime.Today)
                    return "Date of birth cannot be in the future.";
                int maxYears = MaxSpeciesAgeYears.GetValueOrDefault(input.Species, 30);
                if (dob < DateTime.Today.AddYears(-maxYears))
                    return $"Date of birth cannot be more than {maxYears} years ago for {input.Species}.";
            }
            return null;
        }

        private static string? ValidateVaccinationInput(VaccinationInput input)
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

        private static void AddAnimalParams(SqlCommand cmd, AnimalInput input)
        {
            cmd.Parameters.AddWithValue("@FarmId", input.FarmId);
            cmd.Parameters.AddWithValue("@Species", input.Species);
            cmd.Parameters.AddWithValue("@Tag", input.TagNumber.Trim());
            cmd.Parameters.AddWithValue("@Breed", DbNullIfEmpty(input.Breed));
            cmd.Parameters.AddWithValue("@Sex", string.IsNullOrEmpty(input.Sex) ? DBNull.Value : input.Sex);
            cmd.Parameters.AddWithValue("@Dob", input.DateOfBirth.HasValue ? input.DateOfBirth.Value.Date : DBNull.Value);
        }

        private void AddRecordParams(SqlCommand cmd, int animalId, RecordInput record)
        {
            cmd.Parameters.AddWithValue("@Animal", animalId);
            cmd.Parameters.AddWithValue("@Vet", CurrentUserId);
            cmd.Parameters.AddWithValue("@Diagnosis", record.Diagnosis.Trim());
            cmd.Parameters.AddWithValue("@Treatment", DbNullIfEmpty(record.Treatment));
            cmd.Parameters.AddWithValue("@Status",
                AnimalDetails.CaseStatuses.Contains(record.CaseStatus) ? record.CaseStatus : "Open");
            cmd.Parameters.AddWithValue("@Description", DbNullIfEmpty(record.Description));
        }

        private static void AddVaccinationParams(SqlCommand cmd, int animalId, VaccinationInput vacc)
        {
            cmd.Parameters.AddWithValue("@Animal", animalId);
            cmd.Parameters.AddWithValue("@Vaccine", vacc.VaccineName.Trim());
            cmd.Parameters.AddWithValue("@Date", vacc.VaccinationDate!.Value.Date);
            cmd.Parameters.AddWithValue("@Next",
                vacc.NextDueDate.HasValue ? (object)vacc.NextDueDate.Value.Date : DBNull.Value);
        }

        private async Task<bool> FarmBelongsToUserAsync(SqlConnection conn, int farmId)
        {
            await using var cmd = new SqlCommand(
                "SELECT COUNT(*) FROM Farms WHERE farm_ID = @FarmId AND farmer_ID = @UserId", conn);
            cmd.Parameters.AddWithValue("@FarmId", farmId);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync()) > 0;
        }

        private static async Task<bool> TagExistsAsync(SqlConnection conn, string tagNumber, int animalId)
        {
            await using var cmd = new SqlCommand(
                "SELECT COUNT(*) FROM Animals WHERE tag_number = @Tag AND animal_ID <> @AnimalId", conn);
            cmd.Parameters.AddWithValue("@Tag", tagNumber);
            cmd.Parameters.AddWithValue("@AnimalId", animalId);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync()) > 0;
        }

        private async Task<bool> AnimalAccessibleByVetAsync(SqlConnection conn, int id)
        {
            const string sql = @"
                SELECT COUNT(*) FROM Animals a
                WHERE a.animal_ID = @Id
                  AND (
                      EXISTS (SELECT 1 FROM Appointments ap
                              WHERE ap.animal_ID = a.animal_ID
                                AND ap.veterinarian_ID = @UserId
                                AND ap.status IN ('Accepted', 'Completed'))
                      OR EXISTS (SELECT 1 FROM HealthRecords hr
                                 WHERE hr.animal_ID = a.animal_ID
                                   AND hr.veterinarian_ID = @UserId))";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync()) > 0;
        }

        private static AnimalRow ReadAnimal(SqlDataReader reader, bool veterinarian)
        {
            var animal = new AnimalRow
            {
                AnimalId = reader.GetInt32(0),
                FarmId = reader.GetInt32(1),
                FarmName = reader.GetString(2),
                Species = reader.GetString(3),
                TagNumber = reader.GetString(4),
                Breed = reader.IsDBNull(5) ? null : reader.GetString(5),
                Sex = reader.IsDBNull(6) ? null : reader.GetString(6),
                DateOfBirth = reader.IsDBNull(7) ? null : reader.GetDateTime(7)
            };
            if (veterinarian)
            {
                animal.OwnerName = reader.GetString(8);
                animal.District = reader.GetString(9);
            }
            else
            {
                animal.RecordCount = reader.GetInt32(8);
            }
            return animal;
        }

        private async Task<AnimalInfo?> LoadAnimalAsync(SqlConnection conn, int id)
        {
            const string sql = @"
                SELECT a.animal_ID, a.species, a.tag_number, a.breed, a.sex, a.date_of_birth,
                       f.farm_name, f.district, f.sector, f.cell, f.village,
                       o.full_name, o.phone
                FROM Animals a
                JOIN Farms f ON f.farm_ID = a.farm_ID
                JOIN Users o ON o.user_ID = f.farmer_ID
                WHERE a.animal_ID = @Id
                  AND (
                      (@IsVet = 0 AND f.farmer_ID = @UserId)
                      OR (@IsVet = 1 AND (
                          EXISTS (SELECT 1 FROM Appointments ap
                                  WHERE ap.animal_ID = a.animal_ID
                                    AND ap.veterinarian_ID = @UserId
                                    AND ap.status IN ('Accepted', 'Completed'))
                          OR EXISTS (SELECT 1 FROM HealthRecords hr
                                     WHERE hr.animal_ID = a.animal_ID
                                       AND hr.veterinarian_ID = @UserId))))";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@IsVet", IsVet);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            await using var r = await cmd.ExecuteReaderAsync();
            if (!await r.ReadAsync()) return null;

            return new AnimalInfo
            {
                AnimalId = r.GetInt32(0),
                Species = r.GetString(1),
                TagNumber = r.GetString(2),
                Breed = r.IsDBNull(3) ? null : r.GetString(3),
                Sex = r.IsDBNull(4) ? null : r.GetString(4),
                DateOfBirth = r.IsDBNull(5) ? null : r.GetDateTime(5),
                FarmName = r.GetString(6),
                District = r.GetString(7),
                Sector = r.GetString(8),
                Cell = r.GetString(9),
                Village = r.GetString(10),
                OwnerName = r.GetString(11),
                OwnerPhone = r.IsDBNull(12) ? null : r.GetString(12)
            };
        }

        private static async Task<List<RecordEntry>> LoadRecordsAsync(SqlConnection conn, int id)
        {
            const string sql = @"
                SELECT hr.record_ID, hr.record_date, hr.diagnosis, hr.treatment, hr.case_status,
                       hr.description, hr.veterinarian_ID, v.full_name
                FROM HealthRecords hr
                LEFT JOIN Users v ON v.user_ID = hr.veterinarian_ID
                WHERE hr.animal_ID = @Id
                ORDER BY hr.record_date DESC, hr.record_ID DESC";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", id);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<RecordEntry>();
            while (await r.ReadAsync())
            {
                list.Add(new RecordEntry
                {
                    RecordId = r.GetInt32(0),
                    Date = r.GetDateTime(1),
                    Diagnosis = r.IsDBNull(2) ? null : r.GetString(2),
                    Treatment = r.IsDBNull(3) ? null : r.GetString(3),
                    CaseStatus = r.IsDBNull(4) ? null : r.GetString(4),
                    Description = r.IsDBNull(5) ? null : r.GetString(5),
                    VetId = r.IsDBNull(6) ? null : r.GetInt32(6),
                    VetName = r.IsDBNull(7) ? null : r.GetString(7)
                });
            }
            return list;
        }

        private static async Task<List<VaccinationEntry>> LoadVaccinationsAsync(SqlConnection conn, int id)
        {
            const string sql = @"
                SELECT vaccination_ID, vaccine_name, vaccination_date, next_due_date
                FROM Vaccinations
                WHERE animal_ID = @Id
                ORDER BY vaccination_date DESC, vaccination_ID DESC";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", id);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<VaccinationEntry>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            while (await r.ReadAsync())
            {
                var name = r.GetString(1);
                list.Add(new VaccinationEntry
                {
                    Id = r.GetInt32(0),
                    VaccineName = name,
                    VaccinationDate = r.GetDateTime(2),
                    NextDueDate = r.IsDBNull(3) ? null : r.GetDateTime(3),
                    IsLatest = seen.Add(name)
                });
            }
            return list;
        }

        private async Task<List<AnimalAppointment>> LoadAppointmentsAsync(SqlConnection conn, int id)
        {
            const string sql = @"
                SELECT ap.appointment_date, ap.appointment_duration_minutes, ap.status, ap.detail, v.full_name
                FROM Appointments ap
                JOIN Users v ON v.user_ID = ap.veterinarian_ID
                WHERE ap.animal_ID = @Id AND (@IsVet = 0 OR ap.veterinarian_ID = @UserId)
                ORDER BY ap.appointment_date DESC";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@Id", id);
            cmd.Parameters.AddWithValue("@IsVet", IsVet);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<AnimalAppointment>();
            while (await r.ReadAsync())
            {
                list.Add(new AnimalAppointment
                {
                    Date = r.GetDateTime(0),
                    DurationMinutes = r.GetInt32(1),
                    Status = r.GetString(2),
                    Detail = r.IsDBNull(3) ? null : r.GetString(3),
                    VetName = r.GetString(4)
                });
            }
            return list;
        }
    }
}
