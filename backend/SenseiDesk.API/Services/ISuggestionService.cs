using SenseiDesk.API.DTOs.Suggestions;

namespace SenseiDesk.API.Services;

public interface ISuggestionService
{
    Task<(SuggestionDto? Suggestion, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateSuggestionDto dto,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<SuggestionDto> Suggestions, bool Forbidden)> GetMineAsync(
        CallerScope caller,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<SuggestionDto> Suggestions, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        string? status,
        string? category,
        CancellationToken cancellationToken = default);

    Task<(SuggestionDto? Suggestion, bool NotFound, bool Forbidden, string? Error)> RespondAsync(
        CallerScope caller,
        Guid id,
        RespondSuggestionDto dto,
        CancellationToken cancellationToken = default);
}
