using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Tournaments;

public record TournamentDto(
    int Id,
    string Name,
    DateOnly TournamentDate,
    string Location,
    string Status,
    Guid CreatedByUserId,
    DateTime CreatedAt,
    int DivisionsCount);

public record TournamentDetailDto(
    int Id,
    string Name,
    DateOnly TournamentDate,
    string Location,
    string Status,
    Guid CreatedByUserId,
    DateTime CreatedAt,
    IReadOnlyList<TournamentDivisionDto> Divisions);

public class CreateTournamentDto
{
    [Required, MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public DateOnly TournamentDate { get; set; }

    [Required, MaxLength(150)]
    public string Location { get; set; } = string.Empty;
}

public class UpdateTournamentDto
{
    [Required, MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public DateOnly TournamentDate { get; set; }

    [Required, MaxLength(150)]
    public string Location { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Draft";
}

public record TournamentDivisionDto(
    int Id,
    int TournamentId,
    string Name,
    string EventType,
    string Gender,
    int? MinAge,
    int? MaxAge,
    decimal? MinWeightKg,
    decimal? MaxWeightKg,
    string? BeltCategory,
    int EntriesCount,
    int MatchesCount,
    int KataPerformancesCount);

public record TournamentDivisionDetailDto(
    int Id,
    int TournamentId,
    string TournamentName,
    string Name,
    string EventType,
    string Gender,
    int? MinAge,
    int? MaxAge,
    decimal? MinWeightKg,
    decimal? MaxWeightKg,
    string? BeltCategory,
    IReadOnlyList<TournamentEntryDto> Entries,
    IReadOnlyList<KataPerformanceDto> KataPerformances,
    IReadOnlyList<KumiteMatchDto> KumiteMatches);

public class CreateDivisionDto
{
    [Required, MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string EventType { get; set; } = "Kumite";

    [MaxLength(20)]
    public string Gender { get; set; } = "Mixed";

    [Range(4, 100)]
    public int? MinAge { get; set; }

    [Range(4, 100)]
    public int? MaxAge { get; set; }

    [Range(5, 300)]
    public decimal? MinWeightKg { get; set; }

    [Range(5, 300)]
    public decimal? MaxWeightKg { get; set; }

    [MaxLength(60)]
    public string? BeltCategory { get; set; }
}

public class UpdateDivisionDto : CreateDivisionDto
{
}

public record TournamentEntryDto(
    int Id,
    int DivisionId,
    Guid? StudentId,
    string CompetitorName,
    string ClubOrDojoName,
    int? Age,
    decimal? WeightKg,
    string? Gender,
    string? BeltName,
    int? SeedNumber);

public class CreateEntryDto
{
    public Guid? StudentId { get; set; }

    [MaxLength(120)]
    public string? CompetitorName { get; set; }

    [MaxLength(120)]
    public string? ClubOrDojoName { get; set; }

    [Range(4, 100)]
    public int? Age { get; set; }

    [Range(5, 300)]
    public decimal? WeightKg { get; set; }

    [MaxLength(20)]
    public string? Gender { get; set; }

    [MaxLength(60)]
    public string? BeltName { get; set; }

    [Range(1, 1024)]
    public int? SeedNumber { get; set; }
}

public class UpdateEntryDto
{
    [Required, MaxLength(120)]
    public string CompetitorName { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string ClubOrDojoName { get; set; } = string.Empty;

    [Range(4, 100)]
    public int? Age { get; set; }

    [Range(5, 300)]
    public decimal? WeightKg { get; set; }

    [MaxLength(20)]
    public string? Gender { get; set; }

    [MaxLength(60)]
    public string? BeltName { get; set; }

    [Range(1, 1024)]
    public int? SeedNumber { get; set; }
}

public record KataPerformanceDto(
    int Id,
    int DivisionId,
    int EntryId,
    string CompetitorName,
    string ClubOrDojoName,
    string KataName,
    decimal? Judge1Score,
    decimal? Judge2Score,
    decimal? Judge3Score,
    decimal? Judge4Score,
    decimal? Judge5Score,
    decimal? DroppedHigh,
    decimal? DroppedLow,
    decimal? FinalScore,
    int? Rank,
    string Status,
    DateTime UpdatedAt);

public class KataScoreRequestDto
{
    [MaxLength(100)]
    public string? KataName { get; set; }

    [Range(5.0, 10.0)]
    public decimal Judge1Score { get; set; }

    [Range(5.0, 10.0)]
    public decimal Judge2Score { get; set; }

    [Range(5.0, 10.0)]
    public decimal Judge3Score { get; set; }

    [Range(5.0, 10.0)]
    public decimal Judge4Score { get; set; }

    [Range(5.0, 10.0)]
    public decimal Judge5Score { get; set; }
}

public record KumiteMatchDto(
    int Id,
    int? DivisionId,
    int RoundNumber,
    int MatchNumber,
    int? AkaEntryId,
    int? AoEntryId,
    string AkaName,
    string AoName,
    int AkaScore,
    int AoScore,
    bool AkaSenshu,
    bool AoSenshu,
    int AkaPenalties,
    int AoPenalties,
    int DurationSeconds,
    int RemainingSeconds,
    bool IsTimerRunning,
    DateTime? TimerStartedAtUtc,
    string Status,
    string? WinnerSide,
    bool MercyRuleTriggered,
    DateTime UpdatedAt);

public class QuickKumiteDto
{
    [Required, MaxLength(120)]
    public string AkaName { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string AoName { get; set; } = string.Empty;

    [Range(30, 600)]
    public int DurationSeconds { get; set; } = 120;
}

public class KumiteActionDto
{
    [Required, MaxLength(20)]
    public string Action { get; set; } = string.Empty;

    [MaxLength(10)]
    public string? Side { get; set; }

    [MaxLength(20)]
    public string? ScoreType { get; set; }

    [MaxLength(10)]
    public string? WinnerSide { get; set; }

    [Range(30, 600)]
    public int? DurationSeconds { get; set; }

    [Range(-60, 60)]
    public int? DeltaSeconds { get; set; }
}

public record GenerateBracketResultDto(
    int DivisionId,
    string EventType,
    int TotalEntries,
    int CreatedCount,
    int ByeCount,
    IReadOnlyList<KumiteMatchDto> Matches,
    IReadOnlyList<KataPerformanceDto> KataPerformances);
