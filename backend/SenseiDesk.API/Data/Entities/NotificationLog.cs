namespace SenseiDesk.API.Data.Entities;

public static class NotificationChannels
{
    public const string WhatsApp = "WhatsApp";
    public const string Email = "Email";
    public const string WebPush = "WebPush";

    public static bool IsValid(string channel) =>
        channel is WhatsApp or Email or WebPush;
}

public static class NotificationStatuses
{
    public const string Sent = "Sent";
    public const string Failed = "Failed";
}

public static class NotificationCategories
{
    public const string AbsenteeAlert = "AbsenteeAlert";
    public const string FeeReminder = "FeeReminder";
    public const string FeeReceipt = "FeeReceipt";
    public const string BeltExam = "BeltExam";
    public const string Notice = "Notice";
    public const string Custom = "Custom";

    public static bool IsValid(string category) =>
        category is AbsenteeAlert or FeeReminder or FeeReceipt or BeltExam or Notice or Custom;
}

/// <summary>
/// Audit log entry for outbound WhatsApp, Email, and Web Push notifications.
/// </summary>
public class NotificationLog
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
    public string Channel { get; set; } = NotificationChannels.WhatsApp;
    public string Category { get; set; } = NotificationCategories.Custom;
    public string RecipientPhone { get; set; } = string.Empty;
    public string MessagePreview { get; set; } = string.Empty;
    public string Status { get; set; } = NotificationStatuses.Sent;
    public Guid? SentByUserId { get; set; }
    public User? SentByUser { get; set; }
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
}
