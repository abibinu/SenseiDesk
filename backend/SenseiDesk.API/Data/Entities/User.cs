namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Canonical role names used for RBAC across SenseiDesk.
/// </summary>
public static class UserRoles
{
    public const string ChiefInstructor = "ChiefInstructor";
    public const string BranchInstructor = "BranchInstructor";
    public const string Judge = "Judge";
    public const string Student = "Student";
    public const string StudentParent = "StudentParent";
}

/// <summary>
/// Represents an authenticated system user (Chief Instructor, Branch Instructor, Judge, or Parent/Student).
/// </summary>
public class User
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = UserRoles.BranchInstructor;
    public Guid? BranchId { get; set; }
    public Branch? Branch { get; set; }
    public Guid? StudentId { get; set; }
    public Student? Student { get; set; }
    public ICollection<InstructorAssignment> InstructorAssignments { get; set; } = [];
    public bool IsActive { get; set; } = true;
    public int TokenVersion { get; set; } = 1;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

