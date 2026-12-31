using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Attendance;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/attendance")]
[Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
public class AttendanceController(IAttendanceService attendanceService, ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<AttendanceSheetItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetDailySheet(
        [FromQuery] Guid? branchId,
        [FromQuery] DateOnly? date,
        CancellationToken cancellationToken)
    {
        var targetDate = date ?? TodayIst();
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (items, forbidden, error) = await attendanceService.GetDailySheetAsync(
            caller,
            branchId,
            targetDate,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || items is null)
        {
            return Problem(
                title: "Invalid attendance query",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(items);
    }

    [HttpPost("bulk")]
    [ProducesResponseType(typeof(BulkAttendanceResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> SaveBulk(
        [FromBody] BulkAttendanceRequestDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (result, forbidden, error) = await attendanceService.SaveBulkAsync(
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
                title: "Invalid attendance payload",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(result);
    }

    [HttpGet("absentee-alerts")]
    [ProducesResponseType(typeof(IReadOnlyList<AbsenteeAlertDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAbsenteeAlerts(
        [FromQuery] Guid? branchId,
        [FromQuery] int threshold = 3,
        CancellationToken cancellationToken = default)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (alerts, forbidden, error) = await attendanceService.GetAbsenteeAlertsAsync(
            caller,
            branchId,
            threshold,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || alerts is null)
        {
            return Problem(
                title: "Invalid absentee alert query",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(alerts);
    }

    [HttpDelete]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> DeleteDailySheet(
        [FromQuery] Guid? branchId,
        [FromQuery] DateOnly? date,
        CancellationToken cancellationToken = default)
    {
        if (!date.HasValue || date.Value == default)
        {
            return Problem(
                title: "Invalid attendance reset query",
                detail: "Query parameter 'date' is required.",
                statusCode: StatusCodes.Status400BadRequest);
        }

        var targetDate = date.Value;
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (deletedCount, forbidden, error) = await attendanceService.DeleteByBranchAndDateAsync(
            caller,
            branchId,
            targetDate,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null)
        {
            return Problem(
                title: "Invalid attendance reset query",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(new { deletedCount, date = targetDate });
    }

    private static DateOnly TodayIst() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

    private ObjectResult ForbiddenBranchProblem() => Problem(
        title: "Forbidden",
        detail: "You are not authorized to access or record attendance outside your assigned branch.",
        statusCode: StatusCodes.Status403Forbidden);
}
