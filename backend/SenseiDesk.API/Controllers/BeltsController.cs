using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/belts")]
[Authorize]
public class BeltsController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var belts = await dbContext.BeltRanks
            .AsNoTracking()
            .OrderBy(b => b.OrderIndex)
            .Select(b => new
            {
                b.Id,
                b.Name,
                b.OrderIndex,
                b.ColorHex
            })
            .ToListAsync(cancellationToken);

        return Ok(belts);
    }
}
