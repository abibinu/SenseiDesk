namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Maps a staff user (e.g., BranchInstructor) to one or more assigned dojo branches.
/// </summary>
public class InstructorAssignment
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
}
