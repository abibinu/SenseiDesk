namespace SenseiDesk.API.Data.Entities;

public static class SuggestionCategories
{
    public const string Training = "Training";
    public const string Schedule = "Schedule";
    public const string Facility = "Facility";
    public const string Other = "Other";

    public static readonly IReadOnlyList<string> All = [Training, Schedule, Facility, Other];

    public static bool IsValid(string? category) =>
        category is Training or Schedule or Facility or Other;
}

public static class SuggestionStatuses
{
    public const string Open = "Open";
    public const string Reviewed = "Reviewed";
    public const string Resolved = "Resolved";

    public static readonly IReadOnlyList<string> All = [Open, Reviewed, Resolved];

    public static bool IsValid(string? status) =>
        status is Open or Reviewed or Resolved;
}

/// <summary>
/// Represents a student-submitted suggestion or feedback entry with an optional instructor reply.
/// </summary>
public class StudentSuggestion
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
    public string Category { get; set; } = SuggestionCategories.Other;
    public string Subject { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Status { get; set; } = SuggestionStatuses.Open;
    public string? InstructorReply { get; set; }
    public Guid? RepliedByUserId { get; set; }
    public User? RepliedByUser { get; set; }
    public DateTime? RepliedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
