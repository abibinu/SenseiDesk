using SenseiDesk.API.DTOs.Tournaments;

namespace SenseiDesk.API.Services;

public interface ITournamentService
{
    Task<IReadOnlyList<TournamentDto>> GetTournamentsAsync(CancellationToken cancellationToken = default);
    Task<TournamentDetailDto?> GetTournamentByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<TournamentDivisionDetailDto?> GetDivisionByIdAsync(int divisionId, bool includePii = true, CancellationToken cancellationToken = default);
    Task<TournamentDto> CreateTournamentAsync(Guid createdByUserId, CreateTournamentDto dto, CancellationToken cancellationToken = default);
    Task<(TournamentDto? Tournament, bool NotFound, string? Error)> UpdateTournamentAsync(int id, UpdateTournamentDto dto, CancellationToken cancellationToken = default);
    Task<bool> DeleteTournamentAsync(int id, CancellationToken cancellationToken = default);
    Task<(TournamentDivisionDto? Division, bool NotFound, string? Error)> CreateDivisionAsync(int tournamentId, CreateDivisionDto dto, CancellationToken cancellationToken = default);
    Task<(TournamentDivisionDto? Division, bool NotFound, bool Conflict, string? Error)> UpdateDivisionAsync(int divisionId, UpdateDivisionDto dto, CancellationToken cancellationToken = default);
    Task<bool> DeleteDivisionAsync(int divisionId, CancellationToken cancellationToken = default);
    Task<(TournamentEntryDto? Entry, bool NotFound, string? Error)> AddEntryAsync(int divisionId, CreateEntryDto dto, CancellationToken cancellationToken = default);
    Task<(TournamentEntryDto? Entry, bool NotFound, string? Error)> UpdateEntryAsync(int entryId, UpdateEntryDto dto, CancellationToken cancellationToken = default);
    Task<bool> DeleteEntryAsync(int entryId, CancellationToken cancellationToken = default);
    Task<(GenerateBracketResultDto? Result, bool NotFound, bool Conflict, string? Error)> GenerateBracketAsync(int divisionId, CancellationToken cancellationToken = default);
    Task<KumiteMatchDto> CreateQuickKumiteAsync(QuickKumiteDto dto, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<KataPerformanceDto>? Leaderboard, bool NotFound, string? Error)> ScoreKataAsync(int performanceId, KataScoreRequestDto dto, CancellationToken cancellationToken = default);
    Task<KumiteMatchDto?> GetKumiteMatchAsync(int matchId, CancellationToken cancellationToken = default);
    Task<(KumiteMatchDto? Match, bool NotFound, string? Error)> ApplyKumiteActionAsync(int matchId, KumiteActionDto dto, CancellationToken cancellationToken = default);
}
