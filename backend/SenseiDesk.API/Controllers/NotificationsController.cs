using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notifications;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController(
    INotificationService notificationService,
    IWebPushService webPushService,
    IReminderDispatcher reminderDispatcher,
    ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpPost("log")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(NotificationLogDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> LogNotification(
        [FromBody] CreateNotificationLogDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (log, notFound, forbidden, error) = await notificationService.LogAsync(
            caller,
            request,
            cancellationToken);

        if (notFound)
        {
            return Problem(
                title: "Student not found",
                detail: $"No student with ID '{request.StudentId}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || log is null)
        {
            return Problem(
                title: "Invalid notification log request",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/notifications/logs", log);
    }

    [HttpGet("logs")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<NotificationLogDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetLogs(
        [FromQuery] Guid? branchId,
        [FromQuery] Guid? studentId,
        [FromQuery] string? category,
        [FromQuery] string? channel,
        [FromQuery] int limit = 50,
        CancellationToken cancellationToken = default)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (logs, forbidden) = await notificationService.GetLogsAsync(
            caller,
            branchId,
            studentId,
            category,
            channel,
            limit,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(logs);
    }

    [HttpGet("vapid-public-key")]
    [ProducesResponseType(typeof(VapidPublicKeyDto), StatusCodes.Status200OK)]
    public IActionResult GetVapidPublicKey()
    {
        return Ok(new VapidPublicKeyDto(webPushService.GetPublicKey()));
    }

    [HttpPost("push/subscribe")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SubscribePush(
        [FromBody] PushSubscriptionDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (conflict, error) = await webPushService.SubscribeAsync(caller.UserId, caller.StudentId, request, cancellationToken);

        if (conflict)
        {
            return Problem(
                title: "Subscription conflict",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null)
        {
            return Problem(
                title: "Invalid push subscription",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(new { subscribed = true });
    }

    [HttpPost("push/unsubscribe")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> UnsubscribePush(
        [FromBody] UnsubscribePushDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        await webPushService.UnsubscribeAsync(caller.UserId, request.Endpoint, cancellationToken);
        return Ok(new { unsubscribed = true });
    }

    [HttpPost("run-reminders")]
    [Authorize(Roles = UserRoles.ChiefInstructor)]
    [ProducesResponseType(typeof(ReminderRunSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RunReminders(CancellationToken cancellationToken)
    {
        var summary = await reminderDispatcher.RunDailyRemindersAsync(cancellationToken);
        if (summary is null)
        {
            return Problem(
                title: "Reminder run already in progress",
                detail: "Automated reminders are currently running. Please wait for the current run to finish.",
                statusCode: StatusCodes.Status409Conflict);
        }

        return Ok(summary);
    }

    private ObjectResult ForbiddenBranchProblem() => Problem(
        title: "Forbidden",
        detail: "You are not authorized to access or log notifications outside your assigned branch(es).",
        statusCode: StatusCodes.Status403Forbidden);
}
