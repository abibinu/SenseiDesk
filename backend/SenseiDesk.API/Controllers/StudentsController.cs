using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Students;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/students")]
[Authorize]
public class StudentsController(IStudentService studentService, ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(IReadOnlyList<StudentDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? branchId,
        [FromQuery] int? beltRankId,
        [FromQuery] string? search,
        [FromQuery] bool? isActive,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (students, forbidden) = await studentService.GetAllAsync(
            caller,
            branchId,
            beltRankId,
            search,
            isActive,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(students);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(StudentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (student, notFound, forbidden) = await studentService.GetByIdAsync(
            caller,
            id,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(student);
    }

    [HttpGet("{id:guid}/qr")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor},{UserRoles.Student}")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetQrCode(Guid id, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (pngBytes, dojoIdCode, notFound, forbidden) = await studentService.GetQrCodePngAsync(
            caller,
            id,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden || pngBytes is null)
        {
            return ForbiddenBranchProblem();
        }

        return File(pngBytes, "image/png", $"{dojoIdCode}-qr.png");
    }

    [HttpPost]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(StudentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create([FromBody] CreateStudentDto request, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (student, forbidden, error) = await studentService.CreateAsync(
            caller,
            request,
            cancellationToken);

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || student is null)
        {
            return Problem(
                title: "Invalid student data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return CreatedAtAction(nameof(GetById), new { id = student.Id }, student);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(StudentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateStudentDto request, CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (student, notFound, forbidden, error) = await studentService.UpdateAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (error is not null || student is null)
        {
            return Problem(
                title: "Invalid student data",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(student);
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(StudentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateStatus(
        Guid id,
        [FromBody] UpdateStudentStatusDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (student, notFound, forbidden) = await studentService.UpdateStatusAsync(
            caller,
            id,
            request.IsActive,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        return Ok(student);
    }

    [HttpPost("{id:guid}/portal-account")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(PortalAccountDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreatePortalAccount(
        Guid id,
        [FromBody] CreatePortalAccountDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (account, notFound, forbidden, conflict, error) = await studentService.CreatePortalAccountAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Portal account conflict",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || account is null)
        {
            return Problem(
                title: "Invalid portal account request",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Created($"/api/students/{id}", account);
    }

    [HttpPut("{id:guid}/portal-account")]
    [Authorize(Roles = $"{UserRoles.ChiefInstructor},Admin,{UserRoles.BranchInstructor}")]
    [ProducesResponseType(typeof(PortalAccountDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> UpdatePortalAccount(
        Guid id,
        [FromBody] UpdatePortalAccountDto request,
        CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (account, notFound, forbidden, conflict, error) = await studentService.UpdatePortalAccountAsync(
            caller,
            id,
            request,
            cancellationToken);

        if (notFound)
        {
            return StudentNotFoundProblem(id);
        }

        if (forbidden)
        {
            return ForbiddenBranchProblem();
        }

        if (conflict)
        {
            return Problem(
                title: "Portal account conflict",
                detail: error,
                statusCode: StatusCodes.Status409Conflict);
        }

        if (error is not null || account is null)
        {
            return Problem(
                title: "Invalid portal account request",
                detail: error,
                statusCode: StatusCodes.Status400BadRequest);
        }

        return Ok(account);
    }

    private ObjectResult ForbiddenBranchProblem() => Problem(
        title: "Forbidden",
        detail: "You are not authorized to access or modify students outside your assigned branch.",
        statusCode: StatusCodes.Status403Forbidden);

    private ObjectResult StudentNotFoundProblem(Guid id) => Problem(
        title: "Student not found",
        detail: $"No student with ID '{id}' was found.",
        statusCode: StatusCodes.Status404NotFound);
}
