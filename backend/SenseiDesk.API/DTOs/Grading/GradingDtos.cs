using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Grading;

public class BeltRankDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int OrderIndex { get; set; }
    public int MinClassesRequired { get; set; }
    public int MinMonthsRequired { get; set; }
    public string ColorHex { get; set; } = string.Empty;
    public string? SyllabusMarkdown { get; set; }
}

public class UpdateBeltRankDto
{
    [Range(0, 1000)]
    public int MinClassesRequired { get; set; }

    [Range(0, 120)]
    public int MinMonthsRequired { get; set; }

    public string? SyllabusMarkdown { get; set; }
}

public class EligibilityItemDto
{
    public Guid StudentId { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public Guid BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public int CurrentBeltRankId { get; set; }
    public string CurrentBeltName { get; set; } = string.Empty;
    public string CurrentBeltColorHex { get; set; } = string.Empty;
    public int NextBeltRankId { get; set; }
    public string NextBeltName { get; set; } = string.Empty;
    public string NextBeltColorHex { get; set; } = string.Empty;
    public DateOnly BaselineDate { get; set; }
    public int ClassesAttended { get; set; }
    public int MinClassesRequired { get; set; }
    public int MonthsCompleted { get; set; }
    public int MinMonthsRequired { get; set; }
    public bool IsEligible { get; set; }
}

public class BeltExamDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public DateOnly ExamDate { get; set; }
    public Guid? BranchId { get; set; }
    public string? BranchName { get; set; }
    public string ExaminerName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class CreateBeltExamDto
{
    [Required]
    [MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [Required]
    public DateOnly ExamDate { get; set; }

    public Guid? BranchId { get; set; }

    [Required]
    [MaxLength(120)]
    public string ExaminerName { get; set; } = string.Empty;
}

public class BeltGradingResultDto
{
    public Guid Id { get; set; }
    public Guid BeltExamId { get; set; }
    public Guid StudentId { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public int FromBeltRankId { get; set; }
    public string FromBeltName { get; set; } = string.Empty;
    public int TargetBeltRankId { get; set; }
    public string TargetBeltName { get; set; } = string.Empty;
    public string TargetBeltColorHex { get; set; } = string.Empty;
    public decimal KihonScore { get; set; }
    public decimal KataScore { get; set; }
    public decimal KumiteScore { get; set; }
    public decimal FitnessScore { get; set; }
    public decimal TotalScore { get; set; }
    public bool Passed { get; set; }
    public string? Remarks { get; set; }
    public string? OverrideReason { get; set; }
    public DateOnly? PreviousBeltPromotionDate { get; set; }
    public string? CertificateNumber { get; set; }
    public DateTime GradedAt { get; set; }
}

public class EvaluateStudentDto
{
    [Required]
    public Guid StudentId { get; set; }

    public int? TargetBeltRankId { get; set; }

    [Range(0, 25)]
    public decimal KihonScore { get; set; }

    [Range(0, 25)]
    public decimal KataScore { get; set; }

    [Range(0, 25)]
    public decimal KumiteScore { get; set; }

    [Range(0, 25)]
    public decimal FitnessScore { get; set; }

    public bool Passed { get; set; }

    public string? Remarks { get; set; }

    [MaxLength(300)]
    public string? OverrideReason { get; set; }
}
