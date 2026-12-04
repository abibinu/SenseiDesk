namespace SenseiDesk.API.Data.Entities;

public static class BeltExamStatuses
{
    public const string Scheduled = "Scheduled";
    public const string Completed = "Completed";
}

/// <summary>
/// Represents a scheduled or completed belt grading examination session.
/// </summary>
public class BeltExam
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public DateOnly ExamDate { get; set; }
    public Guid? BranchId { get; set; }
    public Branch? Branch { get; set; }
    public string ExaminerName { get; set; } = string.Empty;
    public string Status { get; set; } = BeltExamStatuses.Scheduled;
    public Guid CreatedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
