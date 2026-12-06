using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Branches;

public class BranchDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public decimal DefaultMonthlyFee { get; set; }
    public bool IsActive { get; set; }
}

public class CreateBranchDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public string Address { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Contact phone must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string ContactPhone { get; set; } = string.Empty;

    [Range(0, 100000)]
    public decimal DefaultMonthlyFee { get; set; } = 600.00m;
}

public class UpdateBranchDto
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public string Address { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    [RegularExpression(@"^\+?(?:[0-9][\s-]*){10,15}$", ErrorMessage = "Contact phone must contain 10 to 15 digits (optional + prefix, spaces, or hyphens).")]
    public string ContactPhone { get; set; } = string.Empty;

    [Range(0, 100000)]
    public decimal DefaultMonthlyFee { get; set; } = 600.00m;

    public bool IsActive { get; set; } = true;
}

