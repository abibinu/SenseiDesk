namespace SenseiDesk.API.Data.Entities;

public static class KataPerformanceStatuses
{
    public const string Pending = "Pending";
    public const string Live = "Live";
    public const string Completed = "Completed";
}

/// <summary>
/// Represents a 5-judge WKF Kata performance and computed score for a tournament entry.
/// </summary>
public class KataPerformance
{
    public int Id { get; set; }
    public int DivisionId { get; set; }
    public TournamentDivision Division { get; set; } = null!;
    public int EntryId { get; set; }
    public TournamentEntry Entry { get; set; } = null!;
    public string KataName { get; set; } = string.Empty;
    public decimal? Judge1Score { get; set; }
    public decimal? Judge2Score { get; set; }
    public decimal? Judge3Score { get; set; }
    public decimal? Judge4Score { get; set; }
    public decimal? Judge5Score { get; set; }
    public decimal? DroppedHigh { get; set; }
    public decimal? DroppedLow { get; set; }
    public decimal? FinalScore { get; set; }
    public int? Rank { get; set; }
    public string Status { get; set; } = KataPerformanceStatuses.Pending;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
