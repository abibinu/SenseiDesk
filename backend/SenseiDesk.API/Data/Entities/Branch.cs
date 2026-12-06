namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Represents a dojo training branch (e.g., Main Dojo, Prakkanam).
/// </summary>
public class Branch
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public decimal DefaultMonthlyFee { get; set; } = 600.00m;
    public bool IsActive { get; set; } = true;
}

