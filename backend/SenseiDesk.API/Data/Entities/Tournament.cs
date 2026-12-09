namespace SenseiDesk.API.Data.Entities;

public static class TournamentStatuses
{
    public const string Draft = "Draft";
    public const string Live = "Live";
    public const string Completed = "Completed";

    public static bool IsValid(string status) =>
        status is Draft or Live or Completed;
}

/// <summary>
/// Represents a karate tournament event with divisions, entries, and live matches.
/// </summary>
public class Tournament
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateOnly TournamentDate { get; set; }
    public string Location { get; set; } = string.Empty;
    public string Status { get; set; } = TournamentStatuses.Draft;
    public Guid CreatedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public ICollection<TournamentDivision> Divisions { get; set; } = [];
}
