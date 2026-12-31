using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Students;

public class StudentDto
{
    public Guid Id { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public Guid BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public int CurrentBeltRankId { get; set; }
    public string CurrentBeltName { get; set; } = string.Empty;
    public string CurrentBeltColorHex { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public DateOnly DateOfBirth { get; set; }
    public string Gender { get; set; } = string.Empty;
    public decimal WeightKg { get; set; }
    public string ParentPhone { get; set; } = string.Empty;
    public string EmergencyContact { get; set; } = string.Empty;
    public string? MedicalNotes { get; set; }
    public string? PhotoUrl { get; set; }
    public bool IsActive { get; set; }
    public DateOnly JoinedDate { get; set; }
    public bool HasPortalAccount { get; set; }
    public string? PortalEmail { get; set; }
}

public class CreatePortalAccountDto
{
    [Required, EmailAddress, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required, MinLength(8), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
}

public class UpdatePortalAccountDto
{
    [Required, EmailAddress, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [MinLength(8), MaxLength(100)]
    public string? Password { get; set; }
}

public record PortalAccountDto(Guid StudentId, string Email);

public class CreateStudentDto
{
    [Required]
    public Guid BranchId { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int CurrentBeltRankId { get; set; }

    [Required]
    [MaxLength(120)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    public DateOnly DateOfBirth { get; set; }

    [Required]
    [MaxLength(15)]
    public string Gender { get; set; } = string.Empty;

    [Range(5, 300)]
    public decimal WeightKg { get; set; }

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Parent phone must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string ParentPhone { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Emergency contact must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string EmergencyContact { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? MedicalNotes { get; set; }

    [MaxLength(500)]
    [RegularExpression(@"^https?://\S+$", ErrorMessage = "Photo URL must start with http:// or https://.")]
    public string? PhotoUrl { get; set; }

    public DateOnly? JoinedDate { get; set; }
}

public class UpdateStudentDto
{
    [Required]
    public Guid BranchId { get; set; }

    [Required]
    [Range(1, int.MaxValue)]
    public int CurrentBeltRankId { get; set; }

    [Required]
    [MaxLength(120)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    public DateOnly DateOfBirth { get; set; }

    [Required]
    [MaxLength(15)]
    public string Gender { get; set; } = string.Empty;

    [Range(5, 300)]
    public decimal WeightKg { get; set; }

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Parent phone must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string ParentPhone { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Emergency contact must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string EmergencyContact { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? MedicalNotes { get; set; }

    [MaxLength(500)]
    [RegularExpression(@"^https?://\S+$", ErrorMessage = "Photo URL must start with http:// or https://.")]
    public string? PhotoUrl { get; set; }

    public DateOnly? JoinedDate { get; set; }
}

public class UpdateStudentStatusDto
{
    public bool IsActive { get; set; }
}
