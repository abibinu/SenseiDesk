using SenseiDesk.API.DTOs.Notices;

namespace SenseiDesk.API.Services;

public interface INoticeService
{
    Task<IReadOnlyList<NoticeDto>> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default);

    Task<(NoticeDto? Notice, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateNoticeDto dto,
        CancellationToken cancellationToken = default);

    Task<(bool NotFound, bool Forbidden)> DeleteAsync(
        CallerScope caller,
        int id,
        CancellationToken cancellationToken = default);
}
