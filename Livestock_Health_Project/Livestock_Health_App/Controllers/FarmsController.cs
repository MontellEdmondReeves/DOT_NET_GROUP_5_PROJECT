using System.Data.SqlClient;
using Livestock_Health_App.Pages.Farms;
using Livestock_Health_App.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Livestock_Health_App.Controllers
{
    [Authorize(Roles = "Farmer")]
    [Route("api/[controller]")]
    public class FarmsController : ApiControllerBase
    {
        private readonly AuditService _audit;

        public FarmsController(IConfiguration config, AuditService audit) : base(config)
        {
            _audit = audit;
        }

        private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            await using var conn = OpenConnection();
            const string sql = @"
                SELECT f.farm_ID, f.farm_name, f.district, f.sector, f.cell, f.village,
                       (SELECT COUNT(*) FROM Animals a WHERE a.farm_ID = f.farm_ID)
                FROM Farms f
                WHERE f.farmer_ID = @UserId
                ORDER BY f.farm_name";

            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            await using var r = await cmd.ExecuteReaderAsync();

            var farms = new List<FarmRow>();
            while (await r.ReadAsync())
            {
                farms.Add(new FarmRow
                {
                    FarmId = r.GetInt32(0),
                    FarmName = r.GetString(1),
                    District = r.GetString(2),
                    Sector = r.GetString(3),
                    Cell = r.GetString(4),
                    Village = r.GetString(5),
                    AnimalCount = r.GetInt32(6)
                });
            }
            return Ok(farms);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] FarmInput input)
        {
            await using var conn = OpenConnection();
            const string sql = @"
                INSERT INTO Farms (farmer_ID, farm_name, district, sector, cell, village)
                OUTPUT INSERTED.farm_ID
                VALUES (@UserId, @Name, @District, @Sector, @Cell, @Village)";
            await using var cmd = new SqlCommand(sql, conn);
            AddParams(cmd, input);
            int id = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            await _audit.LogAsync(CurrentUserId, null, "FARM_CREATED", $"Farm:{id}", ClientIp, true, input.FarmName.Trim());
            return Ok(new { farmId = id, message = "Farm added." });
        }

        [HttpPut("{id:int}")]
        public async Task<IActionResult> Update(int id, [FromBody] FarmInput input)
        {
            await using var conn = OpenConnection();
            const string sql = @"
                UPDATE Farms
                SET farm_name = @Name, district = @District, sector = @Sector,
                    cell = @Cell, village = @Village
                WHERE farm_ID = @FarmId AND farmer_ID = @UserId";
            await using var cmd = new SqlCommand(sql, conn);
            AddParams(cmd, input);
            cmd.Parameters.AddWithValue("@FarmId", id);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Farm not found." });

            await _audit.LogAsync(CurrentUserId, null, "FARM_UPDATED", $"Farm:{id}", ClientIp, true, input.FarmName.Trim());
            return Ok(new { message = "Farm updated." });
        }

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            await using var conn = OpenConnection();
            const string countSql = @"
                SELECT COUNT(*) FROM Animals a
                JOIN Farms f ON f.farm_ID = a.farm_ID
                WHERE f.farm_ID = @FarmId AND f.farmer_ID = @UserId";
            await using (var countCmd = new SqlCommand(countSql, conn))
            {
                countCmd.Parameters.AddWithValue("@FarmId", id);
                countCmd.Parameters.AddWithValue("@UserId", CurrentUserId);
                if (Convert.ToInt32(await countCmd.ExecuteScalarAsync()) > 0)
                {
                    return BadRequest(new
                    {
                        message = "This farm still has animals. Remove or move them before deleting the farm."
                    });
                }
            }

            const string delSql = "DELETE FROM Farms WHERE farm_ID = @FarmId AND farmer_ID = @UserId";
            await using var cmd = new SqlCommand(delSql, conn);
            cmd.Parameters.AddWithValue("@FarmId", id);
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);

            if (await cmd.ExecuteNonQueryAsync() == 0)
                return NotFound(new { message = "Farm not found." });

            await _audit.LogAsync(CurrentUserId, null, "FARM_DELETED", $"Farm:{id}", ClientIp, true);
            return Ok(new { message = "Farm deleted." });
        }

        private void AddParams(SqlCommand cmd, FarmInput input)
        {
            cmd.Parameters.AddWithValue("@UserId", CurrentUserId);
            cmd.Parameters.AddWithValue("@Name", input.FarmName.Trim());
            cmd.Parameters.AddWithValue("@District", input.District.Trim());
            cmd.Parameters.AddWithValue("@Sector", input.Sector.Trim());
            cmd.Parameters.AddWithValue("@Cell", input.Cell.Trim());
            cmd.Parameters.AddWithValue("@Village", input.Village.Trim());
        }
    }
}
