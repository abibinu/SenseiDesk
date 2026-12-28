using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Notifications;

public class CreateNotificationLogDto
{
    [Required]
    public Guid StudentId { get; set; }

    [Required, MaxLength(30)]
    public string Category { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string RecipientPhone { get; set; } = string.Empty;

    [Required, MaxLength(1000)]
    public string MessagePreview { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Channel { get; set; }
}

public record NotificationLogDto(
    Guid Id,
    Guid StudentId,
    string StudentName,
    string DojoIdCode,
    Guid BranchId,
    string BranchName,
    string Channel,
    string Category,
    string RecipientPhone,
    string MessagePreview,
    string Status,
    Guid? SentByUserId,
    string SentByName,
    DateTime SentAt);

public class PushSubscriptionKeysDto
{
    [Required, MaxLength(500)]
    public string P256dh { get; set; } = string.Empty;

    [Required, MaxLength(500)]
    public string Auth { get; set; } = string.Empty;
}

public class PushSubscriptionDto : IValidatableObject
{
    [Required, MaxLength(1024)]
    public string Endpoint { get; set; } = string.Empty;

    [Required]
    public PushSubscriptionKeysDto Keys { get; set; } = new();

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!Services.WebPushService.IsAllowedPushEndpoint(Endpoint, out var reason))
        {
            yield return new ValidationResult(reason ?? "Invalid push subscription endpoint.", [nameof(Endpoint)]);
        }
    }
}

public class UnsubscribePushDto
{
    [Required, MaxLength(1024)]
    public string Endpoint { get; set; } = string.Empty;
}

public record VapidPublicKeyDto(string PublicKey);

public record ReminderRunSummaryDto(int EmailsSent, int PushSent, int Skipped);
