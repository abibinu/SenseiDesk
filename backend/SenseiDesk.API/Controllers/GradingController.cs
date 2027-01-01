using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Grading;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/grading")]
[Authorize]
public class GradingController(IBeltGradingService gradingService, ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet("eligibility")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibilityItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetEligibility(
        [FromQuery] Guid? branchId,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (items, forbidden) = await gradingService.GetEligibilityAsync(
            caller,
            branchId,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(items);
    }

    [HttpGet("exams")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<BeltExamDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetExams(
        [FromQuery] Guid? branchId,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (exams, forbidden) = await gradingService.GetExamsAsync(
            caller,
            branchId,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(exams);
    }

    [HttpPost("exams")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(BeltExamDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> CreateExam(
        [FromBody] CreateBeltExamDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (exam, forbidden, error) = await gradingService.CreateExamAsync(
            caller,
            request,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || exam is null)
        {
            return Problem(
                title: "Invalid exam data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/grading/exams/{exam.Id}", exam);
    }

    [HttpGet("exams/{examId:guid}/results")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<BeltGradingResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetExamResults(Guid examId, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (results, notFound, forbidden) = await gradingService.GetExamResultsAsync(
            caller,
            examId,
            cancellationToken);

        if (notFound)
        {
            return ExamNotFoundProblem(examId);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(results);
    }

    [HttpPost("exams/{examId:guid}/evaluate")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(BeltGradingResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> EvaluateStudent(
        Guid examId,
        [FromBody] EvaluateStudentDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (result, notFound, forbidden, conflict, error) = await gradingService.EvaluateStudentAsync(
            caller,
            examId,
            request,
            cancellationToken);

        if (notFound)
        {
            return ExamNotFoundProblem(examId);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Grading result conflict",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || result is null)
        {
            return Problem(
                title: "Invalid grading evaluation",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(result);
    }

    [HttpGet("results/{resultId:guid}/certificate")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor},{UserRoles.Student}")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadCertificate(Guid resultId, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (pdfBytes, fileName, notFound, forbidden, error) = await gradingService.GenerateCertificatePdfAsync(
            caller,
            resultId,
            cancellationToken);

        if (notFound)
        {
            return Problem(
                title: "Grading result not found",
                detail: $"No grading result with ID '{resultId}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || pdfBytes is null)
        {
            return Problem(
                title: "Certificate unavailable",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return File(pdfBytes, "application/pdf", fileName);
    }

    [HttpDelete("exams/{examId:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteExam(Guid examId, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (notFound, forbidden, conflict, error) = await gradingService.DeleteExamAsync(
            caller,
            examId,
            cancellationToken);

        if (notFound)
        {
            return ExamNotFoundProblem(examId);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Cannot delete exam",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    [HttpDelete("results/{resultId:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},{UserRoles.BranchInstructor}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteResult(Guid resultId, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (notFound, forbidden, conflict, error) = await gradingService.DeleteResultAsync(
            caller,
            resultId,
            cancellationToken);

        if (notFound)
        {
            return Problem(
                title: "Grading result not found",
                detail: $"No grading result with ID '{resultId}' was found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Cannot delete grading result",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        return NoContent();
    }

    private ObjectResult ForbiddenBranchProblem() => Problem(
        title: "Forbidden",
        detail: "You are not authorized to access or grade students outside your assigned branch(es).",
        statusCode: StatusCodes.Status403Forbidden);

    private ObjectResult ExamNotFoundProblem(Guid examId) => Problem(
        title: "Exam not found",
        detail: $"No belt exam with ID '{examId}' was found.",
        statusCode: StatusCodes.Status404NotFound);
}
