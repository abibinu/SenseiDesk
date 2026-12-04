using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Grading;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/grading")]
[Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
public class GradingController(IBeltGradingService gradingService) : ControllerBase
{
    [HttpGet("eligibility")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibilityItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetEligibility(
        [FromQuery] Guid? branchId,
        CancellationToken cancellationToken)
    {
        var (items, forbidden) = await gradingService.GetEligibilityAsync(
            User.GetCallerScope(),
            branchId,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(items);
    }

    [HttpGet("exams")]
    [ProducesResponseType(typeof(IReadOnlyList<BeltExamDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetExams(
        [FromQuery] Guid? branchId,
        CancellationToken cancellationToken)
    {
        var (exams, forbidden) = await gradingService.GetExamsAsync(
            User.GetCallerScope(),
            branchId,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(exams);
    }

    [HttpPost("exams")]
    [ProducesResponseType(typeof(BeltExamDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> CreateExam(
        [FromBody] CreateBeltExamDto request,
        CancellationToken cancellationToken)
    {
        var (exam, forbidden, error) = await gradingService.CreateExamAsync(
            User.GetCallerScope(),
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
    [ProducesResponseType(typeof(IReadOnlyList<BeltGradingResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetExamResults(Guid examId, CancellationToken cancellationToken)
    {
        var (results, notFound, forbidden) = await gradingService.GetExamResultsAsync(
            User.GetCallerScope(),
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
    [ProducesResponseType(typeof(BeltGradingResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> EvaluateStudent(
        Guid examId,
        [FromBody] EvaluateStudentDto request,
        CancellationToken cancellationToken)
    {
        var (result, notFound, forbidden, error) = await gradingService.EvaluateStudentAsync(
            User.GetCallerScope(),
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
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DownloadCertificate(Guid resultId, CancellationToken cancellationToken)
    {
        var (pdfBytes, fileName, notFound, forbidden, error) = await gradingService.GenerateCertificatePdfAsync(
            User.GetCallerScope(),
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
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteExam(Guid examId, CancellationToken cancellationToken)
    {
        var (notFound, forbidden) = await gradingService.DeleteExamAsync(
            User.GetCallerScope(),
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

        return NoContent();
    }

    [HttpDelete("results/{resultId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteResult(Guid resultId, CancellationToken cancellationToken)
    {
        var (notFound, forbidden) = await gradingService.DeleteResultAsync(
            User.GetCallerScope(),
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
