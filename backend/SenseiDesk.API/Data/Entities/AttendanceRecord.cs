namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Canonical attendance status values for daily roll call.
/// </summary>
public static class AttendanceStatuses
{
    public const string Present = "Present";
    public const string Absent = "Absent";
    public const string Late = "Late";

    public static bool IsValid(string status) =>
        status is Present or Absent or Late;
}

/// <summary>
/// Represents a student's daily attendance entry for a specific branch and date.
/// </summary>
public class AttendanceRecord
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
    public DateOnly AttendanceDate { get; set; }
    public string Status { get; set; } = AttendanceStatuses.Present;
    public Guid MarkedByUserId { get; set; }
    public User MarkedByUser { get; set; } = null!;
    public DateTime MarkedAt { get; set; } = DateTime.UtcNow;
}
