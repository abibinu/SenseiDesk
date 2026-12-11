using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notices;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/notices")]
[Authorize]
public class NoticesController(
    INoticeService noticeService,
    IWebPushService webPushService,
    ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<NoticeDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? branchId,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var notices = await noticeService.GetAllAsync(caller, branchId, cancellationToken);
        return Ok(notices);
    }

    [HttpPost]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(NoticeDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create(
        [FromBody] CreateNoticeDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (notice, forbidden, error) = await noticeService.CreateAsync(caller, request, cancellationToken);

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "Branch instructors can only post notices to their own assigned branch(es).",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (error is not null || notice is null)
        {
            return Problem(
                title: "Invalid notice data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        await webPushService.SendNoticeBroadcastAsync(
            notice.BranchId,
            $"New Notice ({notice.Category}): {notice.Title}",
            notice.Content.Length > 140 ? $"{notice.Content[..140]}..." : notice.Content,
            "/notices",
            cancellationToken);

        return Created($"/api/notices/{notice.Id}", notice);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (notFound, forbidden) = await noticeService.DeleteAsync(caller, id, cancellationToken);

        if (notFound)
        {
            return Problem(
                title: "Notice not found",
                detail: $"No notice with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "You are not authorized to delete academy-wide notices or notices from other branches.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return NoContent();
    }
}
