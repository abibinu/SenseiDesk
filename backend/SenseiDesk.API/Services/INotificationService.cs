using SenseiDesk.API.DTOs.Notifications;

namespace SenseiDesk.API.Services;

public interface INotificationService
{
    Task<(NotificationLogDto? Log, bool NotFound, bool Forbidden, string? Error)> LogAsync(
        CallerScope caller,
        CreateNotificationLogDto dto,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<NotificationLogDto>? Logs, bool Forbidden)> GetLogsAsync(
        CallerScope caller,
        Guid? branchId,
        Guid? studentId,
        string? category,
        string? channel,
        int limit = 50,
        CancellationToken cancellationToken = default);
}
