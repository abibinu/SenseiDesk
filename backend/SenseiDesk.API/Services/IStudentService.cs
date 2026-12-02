using SenseiDesk.API.DTOs.Students;

namespace SenseiDesk.API.Services;

public interface IStudentService
{
    Task<(IReadOnlyList<StudentDto>? Students, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        int? beltRankId,
        string? search,
        bool? isActive,
        CancellationToken cancellationToken = default);

    Task<(StudentDto? Student, bool NotFound, bool Forbidden)> GetByIdAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default);

    Task<(byte[]? PngBytes, string? DojoIdCode, bool NotFound, bool Forbidden)> GetQrCodePngAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default);

    Task<(StudentDto? Student, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateStudentDto dto,
        CancellationToken cancellationToken = default);

    Task<(StudentDto? Student, bool NotFound, bool Forbidden, string? Error)> UpdateAsync(
        CallerScope caller,
        Guid id,
        UpdateStudentDto dto,
        CancellationToken cancellationToken = default);

    Task<(StudentDto? Student, bool NotFound, bool Forbidden)> UpdateStatusAsync(
        CallerScope caller,
        Guid id,
        bool isActive,
        CancellationToken cancellationToken = default);
}
