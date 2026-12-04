using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Grading;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/belt-ranks")]
[Authorize]
public class BeltRanksController(IBeltRankService beltRankService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BeltRankDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var belts = await beltRankService.GetAllAsync(cancellationToken);
        return Ok(belts);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin")]
    [ProducesResponseType(typeof(BeltRankDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateBeltRankDto request,
        CancellationToken cancellationToken)
    {
        var updated = await beltRankService.UpdateAsync(id, request, cancellationToken);
        if (updated is null)
        {
            return Problem(
                title: "Belt rank not found",
                detail: $"No belt rank with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        return Ok(updated);
    }
}
