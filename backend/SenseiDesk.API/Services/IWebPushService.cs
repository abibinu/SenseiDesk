using SenseiDesk.API.DTOs.Notifications;

namespace SenseiDesk.API.Services;

public interface IWebPushService
{
    string GetPublicKey();

    Task<(bool Conflict, string? Error)> SubscribeAsync(
        Guid userId,
        Guid? studentId,
        PushSubscriptionDto dto,
        CancellationToken cancellationToken = default);

    Task UnsubscribeAsync(
        Guid userId,
        string endpoint,
        CancellationToken cancellationToken = default);

    Task<int> SendToUserAsync(
        Guid userId,
        string title,
        string body,
        string url,
        CancellationToken cancellationToken = default);

    Task<int> SendNoticeBroadcastAsync(
        Guid? branchId,
        string title,
        string body,
        string url,
        CancellationToken cancellationToken = default);
}
