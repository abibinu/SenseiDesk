using SenseiDesk.API.DTOs.Grading;

namespace SenseiDesk.API.Services;

public interface IBeltGradingService
{
    Task<(IReadOnlyList<EligibilityItemDto>? Items, bool Forbidden)> GetEligibilityAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<BeltExamDto>? Exams, bool Forbidden)> GetExamsAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default);

    Task<(BeltExamDto? Exam, bool Forbidden, string? Error)> CreateExamAsync(
        CallerScope caller,
        CreateBeltExamDto dto,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<BeltGradingResultDto>? Results, bool NotFound, bool Forbidden)> GetExamResultsAsync(
        CallerScope caller,
        Guid examId,
        CancellationToken cancellationToken = default);

    Task<(BeltGradingResultDto? Result, bool NotFound, bool Forbidden, bool Conflict, string? Error)> EvaluateStudentAsync(
        CallerScope caller,
        Guid examId,
        EvaluateStudentDto dto,
        CancellationToken cancellationToken = default);

    Task<(byte[]? PdfBytes, string? FileName, bool NotFound, bool Forbidden, string? Error)> GenerateCertificatePdfAsync(
        CallerScope caller,
        Guid resultId,
        CancellationToken cancellationToken = default);

    Task<(bool NotFound, bool Forbidden, bool Conflict, string? Error)> DeleteExamAsync(
        CallerScope caller,
        Guid examId,
        CancellationToken cancellationToken = default);

    Task<(bool NotFound, bool Forbidden, bool Conflict, string? Error)> DeleteResultAsync(
        CallerScope caller,
        Guid resultId,
        CancellationToken cancellationToken = default);
}
