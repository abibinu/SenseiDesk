namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Represents a competitor entry in a tournament division (either an enrolled Student or a guest competitor).
/// </summary>
public class TournamentEntry
{
    public int Id { get; set; }
    public int DivisionId { get; set; }
    public TournamentDivision Division { get; set; } = null!;
    public Guid? StudentId { get; set; }
    public Student? Student { get; set; }
    public string CompetitorName { get; set; } = string.Empty;
    public string ClubOrDojoName { get; set; } = string.Empty;
    public int? Age { get; set; }
    public decimal? WeightKg { get; set; }
    public string? Gender { get; set; }
    public string? BeltName { get; set; }
    public int? SeedNumber { get; set; }
}
