using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Fees;

public class FeeRecordDto
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string? ParentPhone { get; set; }
    public Guid BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public string FeeType { get; set; } = string.Empty;
    public string? BillingMonth { get; set; }
    public decimal Amount { get; set; }
    public DateOnly DueDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? PaidAt { get; set; }
    public string? PaymentMethod { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? Remarks { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class FeeSummaryDto
{
    public decimal TotalCollected { get; set; }
    public decimal TotalPending { get; set; }
    public decimal TotalOverdue { get; set; }
    public int PaidCount { get; set; }
    public int PendingCount { get; set; }
    public int OverdueCount { get; set; }
}

public class GenerateMonthlyFeesDto
{
    [Range(2020, 2100)]
    public int Year { get; set; }

    [Range(1, 12)]
    public int Month { get; set; }

    public Guid? BranchId { get; set; }
}

public class GenerateMonthlyFeesResultDto
{
    public string BillingMonth { get; set; } = string.Empty;
    public int Created { get; set; }
    public int Skipped { get; set; }
}

public class CreateFeeDto
{
    [Required]
    public Guid StudentId { get; set; }

    [Required]
    [MaxLength(20)]
    public string FeeType { get; set; } = string.Empty;

    [RegularExpression(@"^\d{4}-(0[1-9]|1[0-2])$", ErrorMessage = "BillingMonth must use yyyy-MM format.")]
    public string? BillingMonth { get; set; }

    [Range(0.01, 500000)]
    public decimal Amount { get; set; }

    [Required]
    public DateOnly DueDate { get; set; }

    [MaxLength(300)]
    public string? Remarks { get; set; }
}

public class UpdateFeeDto
{
    [Range(0.01, 500000)]
    public decimal Amount { get; set; }

    [Required]
    public DateOnly DueDate { get; set; }

    [MaxLength(300)]
    public string? Remarks { get; set; }
}

public class PayFeeDto
{
    [Required]
    [MaxLength(20)]
    public string PaymentMethod { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Remarks { get; set; }
}
