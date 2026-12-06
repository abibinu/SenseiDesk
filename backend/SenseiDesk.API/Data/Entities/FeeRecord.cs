namespace SenseiDesk.API.Data.Entities;

public static class FeeTypes
{
    public const string Monthly = "Monthly";
    public const string Admission = "Admission";
    public const string BeltExam = "BeltExam";
    public const string Tournament = "Tournament";
    public const string Other = "Other";

    public static bool IsValid(string feeType) =>
        feeType is Monthly or Admission or BeltExam or Tournament or Other;
}

public static class FeeStatuses
{
    public const string Pending = "Pending";
    public const string Paid = "Paid";
    public const string Overdue = "Overdue";
}

public static class PaymentMethods
{
    public const string Cash = "Cash";
    public const string Upi = "UPI";

    public static bool IsValid(string method) =>
        method is Cash or Upi;
}

/// <summary>
/// Represents a student fee invoice/record for monthly tuition, belt exams, tournaments, or other charges.
/// </summary>
public class FeeRecord
{
    public Guid Id { get; set; }
    public Guid StudentId { get; set; }
    public Student Student { get; set; } = null!;
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;
    public string FeeType { get; set; } = FeeTypes.Monthly;
    public string? BillingMonth { get; set; }
    public decimal Amount { get; set; }
    public DateOnly DueDate { get; set; }
    public string Status { get; set; } = FeeStatuses.Pending;
    public DateTime? PaidAt { get; set; }
    public string? PaymentMethod { get; set; }
    public string? ReceiptNumber { get; set; }
    public string? Remarks { get; set; }
    public Guid? RecordedByUserId { get; set; }
    public User? RecordedByUser { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
