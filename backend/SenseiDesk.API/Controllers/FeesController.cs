using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Fees;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/fees")]
[Authorize]
public class FeesController(IFeeService feeService, ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<FeeRecordDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? branchId,
        [FromQuery] string? billingMonth,
        [FromQuery] string? feeType,
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (fees, forbidden) = await feeService.GetAllAsync(
            caller,
            branchId,
            billingMonth,
            feeType,
            status,
            search,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(fees);
    }

    [HttpGet("summary")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(FeeSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetSummary(
        [FromQuery] Guid? branchId,
        [FromQuery] string? billingMonth,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (summary, forbidden) = await feeService.GetSummaryAsync(
            caller,
            branchId,
            billingMonth,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(summary);
    }

    [HttpPost("generate-monthly")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(GenerateMonthlyFeesResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GenerateMonthly(
        [FromBody] GenerateMonthlyFeesDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (result, forbidden, error) = await feeService.GenerateMonthlyAsync(
            caller,
            request,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || result is null)
        {
            return Problem(
                title: "Monthly fee generation failed",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(FeeRecordDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create(
        [FromBody] CreateFeeDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (fee, forbidden, conflict, error) = await feeService.CreateAsync(
            caller,
            request,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Duplicate monthly fee",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || fee is null)
        {
            return Problem(
                title: "Invalid fee data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/fees/{fee.Id}", fee);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(FeeRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateFeeDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (fee, notFound, forbidden, error) = await feeService.UpdateAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return FeeNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || fee is null)
        {
            return Problem(
                title: "Cannot update fee",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(fee);
    }

    [HttpPatch("{id:guid}/pay")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(FeeRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Pay(
        Guid id,
        [FromBody] PayFeeDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (fee, notFound, forbidden, error) = await feeService.PayAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return FeeNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || fee is null)
        {
            return Problem(
                title: "Cannot process payment",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(fee);
    }

    [HttpGet("{id:guid}/receipt")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor},{UserRoles.Student}")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadReceipt(
        Guid id,
        [FromQuery] string format = "pdf",
        CancellationToken cancellationToken = default)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (fileBytes, contentType, fileName, notFound, forbidden, error) = await feeService.GenerateReceiptAsync(
            caller,
            id,
            format,
            cancellationToken);

        if (notFound)
        {
            return FeeNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || fileBytes is null || contentType is null)
        {
            return Problem(
                title: "Receipt unavailable",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return File(fileBytes, contentType, fileName);
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (notFound, forbidden, conflict, error) = await feeService.DeleteAsync(
            caller,
            id,
            cancellationToken);

        if (notFound)
        {
            return FeeNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Cannot delete paid fee",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    private ObjectResult ForbiddenBranchProblem() => Problem(
        title: "Forbidden",
        detail: "You are not authorized to access or manage fees outside your assigned branch(es).",
        statusCode: StatusCodes.Status403Forbidden);

    private ObjectResult FeeNotFoundProblem(Guid id) => Problem(
        title: "Fee record not found",
        detail: $"No fee record with ID '{id}' was found.",
        statusCode: StatusCodes.Status404NotFound);
}
