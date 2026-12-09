namespace SenseiDesk.API.Data.Entities;

public static class KumiteMatchStatuses
{
    public const string Scheduled = "Scheduled";
    public const string Live = "Live";
    public const string Completed = "Completed";
}

public static class KumiteWinnerSides
{
    public const string Aka = "Aka";
    public const string Ao = "Ao";
    public const string Hantei = "Hantei";

    public static bool IsValid(string side) =>
        side is Aka or Ao or Hantei;
}

/// <summary>
/// Represents a Kumite bout (bracketed or standalone quick-kumite) with live WKF scoring and timer state.
/// </summary>
public class KumiteMatch
{
    public int Id { get; set; }
    public int? DivisionId { get; set; }
    public TournamentDivision? Division { get; set; }
    public int RoundNumber { get; set; } = 1;
    public int MatchNumber { get; set; } = 1;
    public int? AkaEntryId { get; set; }
    public TournamentEntry? AkaEntry { get; set; }
    public int? AoEntryId { get; set; }
    public TournamentEntry? AoEntry { get; set; }
    public string AkaName { get; set; } = string.Empty;
    public string AoName { get; set; } = string.Empty;
    public int AkaScore { get; set; }
    public int AoScore { get; set; }
    public bool AkaSenshu { get; set; }
    public bool AoSenshu { get; set; }
    public int AkaPenalties { get; set; }
    public int AoPenalties { get; set; }
    public int DurationSeconds { get; set; } = 120;
    public int RemainingSeconds { get; set; } = 120;
    public bool IsTimerRunning { get; set; }
    public DateTime? TimerStartedAtUtc { get; set; }
    public string Status { get; set; } = KumiteMatchStatuses.Scheduled;
    public string? WinnerSide { get; set; }
    public bool MercyRuleTriggered { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
