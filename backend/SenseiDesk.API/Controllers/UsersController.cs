using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Users;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin")]
public class UsersController(IUserService userService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<StaffUserDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? role,
        [FromQuery] Guid? branchId,
        [FromQuery] bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var users = await userService.GetAllAsync(role, branchId, includeInactive, cancellationToken);
        return Ok(users);
    }

    [HttpPost]
    [ProducesResponseType(typeof(StaffUserDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Create([FromBody] CreateStaffUserDto request, CancellationToken cancellationToken)
    {
        var (user, conflict, error) = await userService.CreateAsync(request, cancellationToken);

        if (conflict)
        {
            return Problem(
                title: "Duplicate email",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || user is null)
        {
            return Problem(
                title: "Invalid staff account data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/users/{user.Id}", user);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(StaffUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStaffUserDto request, CancellationToken cancellationToken)
    {
        var (user, notFound, conflict, error) = await userService.UpdateAsync(id, request, cancellationToken);

        if (notFound)
        {
            return UserNotFoundProblem(id);
        }

        if (conflict)
        {
            return Problem(
                title: "Duplicate email",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || user is null)
        {
            return Problem(
                title: "Invalid staff account data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(user);
    }

    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(StaffUserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateStatus(
        Guid id,
        [FromBody] UpdateUserStatusDto request,
        CancellationToken cancellationToken)
    {
        var caller = User.GetCallerScope();
        var (user, notFound, error) = await userService.UpdateStatusAsync(
            caller.UserId,
            id,
            request.IsActive,
            cancellationToken);

        if (notFound)
        {
            return UserNotFoundProblem(id);
        }

        if (error is not null || user is null)
        {
            return Problem(
                title: "Cannot update user status",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(user);
    }

    [HttpPatch("{id:guid}/reset-password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ResetPassword(
        Guid id,
        [FromBody] ResetPasswordDto request,
        CancellationToken cancellationToken)
    {
        var (notFound, _) = await userService.ResetPasswordAsync(id, request.NewPassword, cancellationToken);

        if (notFound)
        {
            return UserNotFoundProblem(id);
        }

        return NoContent();
    }

    private ObjectResult UserNotFoundProblem(Guid id) => Problem(
        title: "User not found",
        detail: $"No user with ID '{id}' was found.",
        statusCode: StatusCodes.Status404NotFound);
}
