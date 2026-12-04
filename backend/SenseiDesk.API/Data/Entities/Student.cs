namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Represents an enrolled karate student with branch assignment, belt rank, and guardian/medical metadata.
/// </summary>
public class Student
{
    public Guid Id { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
    public int CurrentBeltRankId { get; set; }
    public BeltRank CurrentBeltRank { get; set; } = null!;
    public string FullName { get; set; } = string.Empty;
    public DateOnly DateOfBirth { get; set; }
    public string Gender { get; set; } = string.Empty;
    public decimal WeightKg { get; set; }
    public string ParentPhone { get; set; } = string.Empty;
    public string EmergencyContact { get; set; } = string.Empty;
    public string? MedicalNotes { get; set; }
    public string? PhotoUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public DateOnly JoinedDate { get; set; }
    public DateOnly? LastBeltPromotionDate { get; set; }
}
