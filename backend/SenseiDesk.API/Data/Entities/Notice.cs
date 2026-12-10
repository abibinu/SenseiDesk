namespace SenseiDesk.API.Data.Entities;

public static class NoticeCategories
{
    public const string General = "General";
    public const string Exam = "Exam";
    public const string Tournament = "Tournament";
    public const string Holiday = "Holiday";

    public static bool IsValid(string category) =>
        category is General or Exam or Tournament or Holiday;
}

/// <summary>
/// Represents an academy-wide or branch-specific notice board announcement.
/// </summary>
public class Notice
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string Category { get; set; } = NoticeCategories.General;
    public Guid? BranchId { get; set; }
    public Branch? Branch { get; set; }
    public bool IsPinned { get; set; }
    public Guid CreatedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
