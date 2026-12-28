using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Suggestions;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/suggestions")]
[Authorize]
public class SuggestionsController(
    ISuggestionService suggestionService,
    ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpPost]
    [Authorize(Roles = UserRoles.Student)]
    [ProducesResponseType(typeof(SuggestionDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create(
        [FromBody] CreateSuggestionDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (suggestion, forbidden, error) = await suggestionService.CreateAsync(caller, request, cancellationToken);

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "Only active student accounts linked to a student profile can submit suggestions.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (error is not null || suggestion is null)
        {
            return Problem(
                title: "Invalid suggestion",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/suggestions/{suggestion.Id}", suggestion);
    }

    [HttpGet("mine")]
    [Authorize(Roles = UserRoles.Student)]
    [ProducesResponseType(typeof(IReadOnlyList<SuggestionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetMine(CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (suggestions, forbidden) = await suggestionService.GetMineAsync(caller, cancellationToken);

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "Only active student accounts linked to a student profile can view their suggestions.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return Ok(suggestions);
    }

    [HttpGet]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<SuggestionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? branchId,
        [FromQuery] string? status,
        [FromQuery] string? category,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (suggestions, forbidden) = await suggestionService.GetAllAsync(
            caller,
            branchId,
            status,
            category,
            cancellationToken);

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "You are not authorized to view suggestions outside your assigned branch(es).",
                statusCode: StatusCodes.Status403Forbidden);
        }

        return Ok(suggestions);
    }

    [HttpPatch("{id:guid}/respond")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(SuggestionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Respond(
        Guid id,
        [FromBody] RespondSuggestionDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (suggestion, notFound, forbidden, error) = await suggestionService.RespondAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return Problem(
                title: "Suggestion not found",
                detail: $"No suggestion with ID '{id}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "You are not authorized to respond to suggestions outside your assigned branch(es).",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (error is not null || suggestion is null)
        {
            return Problem(
                title: "Invalid suggestion response",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(suggestion);
    }
}
