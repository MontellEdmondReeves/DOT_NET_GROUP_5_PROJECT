using System.Data;
using System.Data.SqlClient;
using System.Text;
using Livestock_Health_App.Pages.Reports;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ReportsIndex = Livestock_Health_App.Pages.Reports.IndexModel;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Veterinarian,Admin")]
    [Route("api/[controller]")]
    public class ReportsController : ApiControllerBase
    {
        private const int MaxListed = 200;

        private const string HrFrom = @"
            FROM HealthRecords hr
            JOIN Animals an ON an.animal_ID = hr.animal_ID
            JOIN Farms f ON f.farm_ID = an.farm_ID";

        private const string HrWhere = @"
            (@IsAdmin = 1 OR hr.veterinarian_ID = @UserId)
            AND (@From IS NULL OR hr.record_date >= @From)
            AND (@To IS NULL OR hr.record_date < DATEADD(day, 1, @To))
            AND (@Species = '' OR an.species = @Species)
            AND (@District = '' OR f.district = @District)
            AND (@Diagnosis = '' OR hr.diagnosis LIKE @DiagLike)
            AND (@Status = '' OR hr.case_status = @Status)";

        private const string VcFrom = @"
            FROM Vaccinations vc
            JOIN Animals an ON an.animal_ID = vc.animal_ID
            JOIN Farms f ON f.farm_ID = an.farm_ID";

        private const string VcWhere = @"
            (@IsAdmin = 1
              OR EXISTS (SELECT 1 FROM HealthRecords h WHERE h.animal_ID = vc.animal_ID AND h.veterinarian_ID = @UserId)
              OR EXISTS (SELECT 1 FROM Appointments p WHERE p.animal_ID = vc.animal_ID AND p.veterinarian_ID = @UserId))
            AND (@From IS NULL OR vc.vaccination_date >= @From)
            AND (@To IS NULL OR vc.vaccination_date <= @To)
            AND (@Species = '' OR an.species = @Species)
            AND (@District = '' OR f.district = @District)";

        private readonly AuditService _audit;

        public ReportsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet]
        public async Task<IActionResult> GetReport(
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null,
            [FromQuery] string? species = null,
            [FromQuery] string? district = null,
            [FromQuery] string? diagnosis = null,
            [FromQuery] string? status = null)
        {
            NormalizeFilters(ref from, ref to, ref species, ref district, ref diagnosis, ref status);

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });

            var districtOptions = new List<string>();
            await using (var cmd = new SqlCommand(
                "SELECT DISTINCT district FROM Farms WHERE district IS NOT NULL ORDER BY district", conn))
            await using (var r = await cmd.ExecuteReaderAsync())
            {
                while (await r.ReadAsync()) districtOptions.Add(r.GetString(0));
            }

            int totalCases = 0, animalsAffected = 0, openCases = 0, underTreatment = 0, resolvedCases = 0;
            await using (var cmd = new SqlCommand(
                $"SELECT COUNT(*), COUNT(DISTINCT hr.animal_ID), SUM(CASE WHEN hr.case_status='Open' THEN 1 ELSE 0 END), SUM(CASE WHEN hr.case_status='Under Treatment' THEN 1 ELSE 0 END), SUM(CASE WHEN hr.case_status='Resolved' THEN 1 ELSE 0 END) {HrFrom} WHERE {HrWhere}", conn))
            {
                AddFilters(cmd, from, to, species, district, diagnosis, status);
                await using var r = await cmd.ExecuteReaderAsync();
                if (await r.ReadAsync())
                {
                    totalCases = r.GetInt32(0);
                    animalsAffected = r.GetInt32(1);
                    openCases = r.IsDBNull(2) ? 0 : r.GetInt32(2);
                    underTreatment = r.IsDBNull(3) ? 0 : r.GetInt32(3);
                    resolvedCases = r.IsDBNull(4) ? 0 : r.GetInt32(4);
                }
            }

            int vaccinationsGiven = 0, animalsVaccinated = 0, overdueVaccinations = 0;
            await using (var cmd = new SqlCommand(
                $"SELECT COUNT(*), COUNT(DISTINCT vc.animal_ID), SUM(CASE WHEN vc.next_due_date < CAST(GETDATE() AS date) THEN 1 ELSE 0 END) {VcFrom} WHERE {VcWhere}", conn))
            {
                AddFilters(cmd, from, to, species, district, diagnosis, status);
                await using var r = await cmd.ExecuteReaderAsync();
                if (await r.ReadAsync())
                {
                    vaccinationsGiven = r.GetInt32(0);
                    animalsVaccinated = r.GetInt32(1);
                    overdueVaccinations = r.IsDBNull(2) ? 0 : r.GetInt32(2);
                }
            }

            var bySpecies = await LoadBreakdownAsync(conn, $"SELECT an.species, COUNT(*) {HrFrom} WHERE {HrWhere} GROUP BY an.species", from, to, species, district, diagnosis, status);
            var byDiagnosis = await LoadBreakdownAsync(conn, $"SELECT hr.diagnosis, COUNT(*) {HrFrom} WHERE {HrWhere} GROUP BY hr.diagnosis", from, to, species, district, diagnosis, status);
            var byDistrict = await LoadBreakdownAsync(conn, $"SELECT f.district, COUNT(*) {HrFrom} WHERE {HrWhere} GROUP BY f.district", from, to, species, district, diagnosis, status);
            var byStatus = await LoadBreakdownAsync(conn, $"SELECT hr.case_status, COUNT(*) {HrFrom} WHERE {HrWhere} GROUP BY hr.case_status", from, to, species, district, diagnosis, status);

            var cases = await LoadCasesAsync(conn, MaxListed + 1, from, to, species, district, diagnosis, status);
            bool casesTruncated = cases.Count > MaxListed;
            if (casesTruncated) cases.RemoveAt(cases.Count - 1);

            return Ok(new
            {
                totalCases,
                animalsAffected,
                openCases,
                underTreatment,
                resolvedCases,
                vaccinationsGiven,
                animalsVaccinated,
                overdueVaccinations,
                bySpecies,
                byDiagnosis,
                byDistrict,
                byStatus,
                cases,
                casesTruncated,
                districtOptions
            });
        }

        [HttpGet("export")]
        public async Task<IActionResult> ExportCsv(
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null,
            [FromQuery] string? species = null,
            [FromQuery] string? district = null,
            [FromQuery] string? diagnosis = null,
            [FromQuery] string? status = null)
        {
            NormalizeFilters(ref from, ref to, ref species, ref district, ref diagnosis, ref status);

            await using var conn = await OpenConnectionAsync();
            if (IsVet && !await IsVerifiedVetAsync(conn))
                return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your veterinarian account is awaiting administrator verification." });
            var cases = await LoadCasesAsync(conn, int.MaxValue, from, to, species, district, diagnosis, status);

            var sb = new StringBuilder();
            sb.AppendLine("Date,Tag number,Species,District,Diagnosis,Treatment,Case status,Veterinarian");
            foreach (var c in cases)
            {
                sb.AppendLine(string.Join(",",
                    Csv(c.Date.ToString("yyyy-MM-dd")), Csv(c.TagNumber), Csv(c.Species), Csv(c.District),
                    Csv(c.Diagnosis), Csv(c.Treatment), Csv(c.CaseStatus), Csv(c.VetName)));
            }

            await _audit.LogAsync(CurrentUserId, null, "REPORT_EXPORTED", "Reports", ClientIp, true, $"{cases.Count} rows");
            var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
            return File(bytes, "text/csv", $"health-report-{DateTime.Today:yyyyMMdd}.csv");
        }

        private static void NormalizeFilters(
            ref DateTime? from, ref DateTime? to,
            ref string? species, ref string? district,
            ref string? diagnosis, ref string? status)
        {
            if (from.HasValue && to.HasValue && from > to) (from, to) = (to, from);
            if (!ReportsIndex.SpeciesList.Contains(species ?? "")) species = "";
            if (!ReportsIndex.CaseStatuses.Contains(status ?? "")) status = "";
            district = district?.Trim() ?? "";
            diagnosis = diagnosis?.Trim() ?? "";
        }

        private void AddFilters(
            SqlCommand cmd, DateTime? from, DateTime? to,
            string? species, string? district, string? diagnosis, string? status)
        {
            cmd.Parameters.Add("@IsAdmin", SqlDbType.Bit).Value = IsAdmin;
            cmd.Parameters.Add("@UserId", SqlDbType.Int).Value = CurrentUserId;
            cmd.Parameters.Add("@From", SqlDbType.DateTime).Value = (object?)from?.Date ?? DBNull.Value;
            cmd.Parameters.Add("@To", SqlDbType.DateTime).Value = (object?)to?.Date ?? DBNull.Value;
            cmd.Parameters.Add("@Species", SqlDbType.NVarChar, 50).Value = species ?? "";
            cmd.Parameters.Add("@District", SqlDbType.NVarChar, 100).Value = district ?? "";
            cmd.Parameters.Add("@Diagnosis", SqlDbType.NVarChar, 200).Value = diagnosis ?? "";
            cmd.Parameters.Add("@DiagLike", SqlDbType.NVarChar, 210).Value = "%" + (diagnosis ?? "") + "%";
            cmd.Parameters.Add("@Status", SqlDbType.NVarChar, 50).Value = status ?? "";
        }

        private async Task<List<BreakdownItem>> LoadBreakdownAsync(
            SqlConnection conn, string sql, DateTime? from, DateTime? to,
            string? species, string? district, string? diagnosis, string? status)
        {
            await using var cmd = new SqlCommand(sql, conn);
            AddFilters(cmd, from, to, species, district, diagnosis, status);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<BreakdownItem>();
            while (await r.ReadAsync())
                list.Add(new BreakdownItem { Label = r.IsDBNull(0) ? "(none)" : r.GetString(0), Count = r.GetInt32(1) });
            return list;
        }

        private async Task<List<CaseRow>> LoadCasesAsync(
            SqlConnection conn, int limit, DateTime? from, DateTime? to,
            string? species, string? district, string? diagnosis, string? status)
        {
            await using var cmd = new SqlCommand(
                $"SELECT TOP (@Limit) hr.record_date, an.animal_ID, an.tag_number, an.species, f.district, hr.diagnosis, hr.treatment, hr.case_status, u.full_name {HrFrom} LEFT JOIN Users u ON u.user_ID = hr.veterinarian_ID WHERE {HrWhere} ORDER BY hr.record_date DESC", conn);
            cmd.Parameters.AddWithValue("@Limit", limit);
            AddFilters(cmd, from, to, species, district, diagnosis, status);
            await using var r = await cmd.ExecuteReaderAsync();
            var list = new List<CaseRow>();
            while (await r.ReadAsync())
            {
                list.Add(new CaseRow
                {
                    Date = r.GetDateTime(0),
                    AnimalId = r.GetInt32(1),
                    TagNumber = r.GetString(2),
                    Species = r.GetString(3),
                    District = r.GetString(4),
                    Diagnosis = r.IsDBNull(5) ? null : r.GetString(5),
                    Treatment = r.IsDBNull(6) ? null : r.GetString(6),
                    CaseStatus = r.IsDBNull(7) ? null : r.GetString(7),
                    VetName = r.IsDBNull(8) ? null : r.GetString(8)
                });
            }
            return list;
        }

        private static string Csv(string? value)
        {
            if (string.IsNullOrEmpty(value)) return "";
            if ("=+-@".Contains(value[0])) value = "'" + value;
            return "\"" + value.Replace("\"", "\"\"") + "\"";
        }
    }
}
