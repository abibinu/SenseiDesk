using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Tournaments;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api")]
[Authorize]
public class TournamentsController(
    ITournamentService tournamentService,
    ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet("tournaments")]
    [ProducesResponseType(typeof(IReadOnlyList<TournamentDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var tournaments = await tournamentService.GetTournamentsAsync(cancellationToken);
        return Ok(tournaments);
    }

    [HttpGet("tournaments/{id:int}")]
    [ProducesResponseType(typeof(TournamentDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(int id, CancellationToken cancellationToken)
    {
        var tournament = await tournamentService.GetTournamentByIdAsync(id, cancellationToken);
        if (tournament is null)
        {
            return NotFoundProblem("Tournament", id);
        }

        return Ok(tournament);
    }

    [HttpGet("divisions/{divisionId:int}")]
    [ProducesResponseType(typeof(TournamentDivisionDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDivisionById(int divisionId, CancellationToken cancellationToken)
    {
        var includeAllPii = User.IsInRole(UserRoles.ChiefInstructor) || User.IsInRole(UserRoles.Judge);
        IReadOnlyCollection<Guid>? allowedBranchIds = null;

        if (!includeAllPii && User.IsInRole(UserRoles.BranchInstructor))
        {
            var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
            allowedBranchIds = caller.AssignedBranchIds;
        }

        var division = await tournamentService.GetDivisionByIdAsync(
            divisionId,
            includeAllPii,
            allowedBranchIds,
            cancellationToken);

        if (division is null)
        {
            return NotFoundProblem("Division", divisionId);
        }

        return Ok(division);
    }

    [HttpPost("tournaments")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateTournamentDto request,
        CancellationToken cancellationToken)
    {
        var caller = User.GetCallerScope();
        var created = await tournamentService.CreateTournamentAsync(caller.UserId, request, cancellationToken);
        return Created($"/api/tournaments/{created.Id}", created);
    }

    [HttpPut("tournaments/{id:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] UpdateTournamentDto request,
        CancellationToken cancellationToken)
    {
        var (tournament, notFound, error) = await tournamentService.UpdateTournamentAsync(id, request, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Tournament", id);
        }

        if (error is not null || tournament is null)
        {
            return Problem(title: "Invalid tournament update", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(tournament);
    }

    [HttpDelete("tournaments/{id:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var (notFound, conflict, error) = await tournamentService.DeleteTournamentAsync(id, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Tournament", id);
        }

        if (conflict)
        {
            return Problem(title: "Tournament delete conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    [HttpPost("tournaments/{id:int}/divisions")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentDivisionDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CreateDivision(
        int id,
        [FromBody] CreateDivisionDto request,
        CancellationToken cancellationToken)
    {
        var (division, notFound, error) = await tournamentService.CreateDivisionAsync(id, request, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Tournament", id);
        }

        if (error is not null || division is null)
        {
            return Problem(title: "Invalid division data", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/divisions/{division.Id}", division);
    }

    [HttpPut("divisions/{divisionId:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentDivisionDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateDivision(
        int divisionId,
        [FromBody] UpdateDivisionDto request,
        CancellationToken cancellationToken)
    {
        var (division, notFound, conflict, error) = await tournamentService.UpdateDivisionAsync(divisionId, request, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Division", divisionId);
        }

        if (conflict)
        {
            return Problem(title: "Division update conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || division is null)
        {
            return Problem(title: "Invalid division update", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(division);
    }

    [HttpDelete("divisions/{divisionId:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteDivision(int divisionId, CancellationToken cancellationToken)
    {
        var (notFound, conflict, error) = await tournamentService.DeleteDivisionAsync(divisionId, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Division", divisionId);
        }

        if (conflict)
        {
            return Problem(title: "Division delete conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    [HttpPost("divisions/{divisionId:int}/entries")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentEntryDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> AddEntry(
        int divisionId,
        [FromBody] CreateEntryDto request,
        CancellationToken cancellationToken)
    {
        var (entry, notFound, conflict, error) = await tournamentService.AddEntryAsync(divisionId, request, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Division", divisionId);
        }

        if (conflict)
        {
            return Problem(title: "Entry conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || entry is null)
        {
            return Problem(title: "Invalid entry data", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/divisions/{divisionId}/entries/{entry.Id}", entry);
    }

    [HttpPut("entries/{entryId:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(TournamentEntryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdateEntry(
        int entryId,
        [FromBody] UpdateEntryDto request,
        CancellationToken cancellationToken)
    {
        var (entry, notFound, conflict, error) = await tournamentService.UpdateEntryAsync(entryId, request, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Entry", entryId);
        }

        if (conflict)
        {
            return Problem(title: "Entry update conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || entry is null)
        {
            return Problem(title: "Invalid entry update", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(entry);
    }

    [HttpDelete("entries/{entryId:int}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteEntry(int entryId, CancellationToken cancellationToken)
    {
        var (notFound, conflict, error) = await tournamentService.DeleteEntryAsync(entryId, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Entry", entryId);
        }

        if (conflict)
        {
            return Problem(title: "Entry delete conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    [HttpPost("divisions/{divisionId:int}/generate-bracket")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(GenerateBracketResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> GenerateBracket(int divisionId, CancellationToken cancellationToken)
    {
        var (result, notFound, conflict, error) = await tournamentService.GenerateBracketAsync(divisionId, cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("Division", divisionId);
        }

        if (conflict)
        {
            return Problem(title: "Bracket regeneration conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || result is null)
        {
            return Problem(title: "Bracket generation failed", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(result);
    }

    [HttpPost("tournaments/quick-kumite")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(KumiteMatchDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateQuickKumite(
        [FromBody] QuickKumiteDto request,
        CancellationToken cancellationToken)
    {
        var match = await tournamentService.CreateQuickKumiteAsync(request, cancellationToken);
        return Created($"/api/kumite/{match.Id}", match);
    }

    [HttpPost("kata/{performanceId:int}/score")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(IReadOnlyList<KataPerformanceDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ScoreKata(
        int performanceId,
        [FromBody] KataScoreRequestDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (leaderboard, notFound, conflict, error) = await tournamentService.ScoreKataAsync(
            performanceId,
            request,
            caller,
            cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("KataPerformance", performanceId);
        }

        if (conflict)
        {
            return Problem(title: "Kata scoring conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || leaderboard is null)
        {
            return Problem(title: "Invalid Kata score", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(leaderboard);
    }

    [HttpGet("kumite/{matchId:int}")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(KumiteMatchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetKumiteMatch(int matchId, CancellationToken cancellationToken)
    {
        var match = await tournamentService.GetKumiteMatchAsync(matchId, cancellationToken);
        if (match is null)
        {
            return NotFoundProblem("KumiteMatch", matchId);
        }

        var isAuthorizedStaff = User.Identity?.IsAuthenticated == true &&
            (User.IsInRole(UserRoles.ChiefInstructor) || User.IsInRole(UserRoles.Judge));

        if (!isAuthorizedStaff && match.Status != KumiteMatchStatuses.Live)
        {
            return NotFoundProblem("KumiteMatch", matchId);
        }

        return Ok(match);
    }

    [HttpPost("kumite/{matchId:int}/action")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.Judge}")]
    [ProducesResponseType(typeof(KumiteMatchDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ApplyKumiteAction(
        int matchId,
        [FromBody] KumiteActionDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (match, notFound, conflict, error) = await tournamentService.ApplyKumiteActionAsync(
            matchId,
            request,
            caller,
            cancellationToken);
        if (notFound)
        {
            return NotFoundProblem("KumiteMatch", matchId);
        }

        if (conflict)
        {
            return Problem(title: "Kumite action conflict", detail: error, statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || match is null)
        {
            return Problem(title: "Invalid Kumite action", detail: error, statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(match);
    }

    private ObjectResult NotFoundProblem(string entity, int id) => Problem(
        title: $"{entity} not found",
        detail: $"No {entity} with ID '{id}' was found.",
        statusCode: StatusCodes.Status404NotFound);
}
