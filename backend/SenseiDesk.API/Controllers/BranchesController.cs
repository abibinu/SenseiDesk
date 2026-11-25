using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Branches;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/branches")]
[Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin")]
public class BranchesController(IBranchService branchService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BranchDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] bool includeInactive = false, CancellationToken cancellationToken = default)
    {
        var branches = await branchService.GetAllAsync(includeInactive, cancellationToken);
        return Ok(branches);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var branch = await branchService.GetByIdAsync(id, cancellationToken);
        if (branch is null)
        {
            return Problem(
                title: "Branch not found",
                detail: $"No branch with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        return Ok(branch);
    }

    [HttpPost]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create([FromBody] CreateBranchDto request, CancellationToken cancellationToken)
    {
        var (branch, error) = await branchService.CreateAsync(request, cancellationToken);
        if (error is not null || branch is null)
        {
            return Problem(
                title: "Duplicate branch",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        return CreatedAtAction(nameof(GetById), new { id = branch.Id }, branch);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(BranchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateBranchDto request, CancellationToken cancellationToken)
    {
        var (branch, notFound, error) = await branchService.UpdateAsync(id, request, cancellationToken);
        if (notFound)
        {
            return Problem(
                title: "Branch not found",
                detail: $"No branch with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (error is not null || branch is null)
        {
            return Problem(
                title: "Duplicate branch",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        return Ok(branch);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var deleted = await branchService.SoftDeleteAsync(id, cancellationToken);
        if (!deleted)
        {
            return Problem(
                title: "Branch not found",
                detail: $"No branch with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        return NoContent();
    }
}

