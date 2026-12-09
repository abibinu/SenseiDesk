namespace SenseiDesk.API.Data.Entities;

public static class TournamentEventTypes
{
    public const string Kata = "Kata";
    public const string Kumite = "Kumite";

    public static bool IsValid(string eventType) =>
        eventType is Kata or Kumite;
}

/// <summary>
/// Represents a competition division (age, weight, gender, belt, and Kata/Kumite discipline) within a tournament.
/// </summary>
public class TournamentDivision
{
    public int Id { get; set; }
    public int TournamentId { get; set; }
    public Tournament Tournament { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string EventType { get; set; } = TournamentEventTypes.Kumite;
    public string Gender { get; set; } = "Mixed";
    public int? MinAge { get; set; }
    public int? MaxAge { get; set; }
    public decimal? MinWeightKg { get; set; }
    public decimal? MaxWeightKg { get; set; }
    public string? BeltCategory { get; set; }
    public ICollection<TournamentEntry> Entries { get; set; } = [];
    public ICollection<KataPerformance> KataPerformances { get; set; } = [];
    public ICollection<KumiteMatch> KumiteMatches { get; set; } = [];
}
