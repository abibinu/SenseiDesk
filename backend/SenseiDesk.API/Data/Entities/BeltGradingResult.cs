namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Represents an individual student's evaluation and promotion result within a BeltExam.
/// </summary>
public class BeltGradingResult
{
    public Guid Id { get; set; }
    public Guid BeltExamId { get; set; }
    public BeltExam BeltExam { get; set; } = null!;
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public int FromBeltRankId { get; set; }
    public BeltRank FromBeltRank { get; set; } = null!;
    public int TargetBeltRankId { get; set; }
    public BeltRank TargetBeltRank { get; set; } = null!;
    public decimal KihonScore { get; set; }
    public decimal KataScore { get; set; }
    public decimal KumiteScore { get; set; }
    public decimal FitnessScore { get; set; }
    public bool Passed { get; set; }
    public string? Remarks { get; set; }
    public string? OverrideReason { get; set; }
    public DateOnly? PreviousBeltPromotionDate { get; set; }
    public string? CertificateNumber { get; set; }
    public Guid GradedByUserId { get; set; }
    public User GradedByUser { get; set; } = null!;
    public DateTime GradedAt { get; set; } = DateTime.UtcNow;
}
