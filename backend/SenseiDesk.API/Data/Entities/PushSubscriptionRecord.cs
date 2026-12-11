namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Browser Web Push (VAPID) subscription for a logged-in user (e.g., Student/Parent portal).
/// </summary>
public class PushSubscriptionRecord
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public Guid? StudentId { get; set; }
    public Student? Student { get; set; }
    public string Endpoint { get; set; } = string.Empty;
    public string P256dh { get; set; } = string.Empty;
    public string Auth { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
