using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Tournaments;

namespace SenseiDesk.API.Services;

public record WkfKataResult(
    decimal FinalScore,
    decimal DroppedLow,
    decimal DroppedHigh);

public interface IWkfScoringService
{
    WkfKataResult CalculateKataScore(IReadOnlyList<decimal> scores);
    void RankKataPerformances(IList<KataPerformance> performances);
    string? ApplyKumiteAction(KumiteMatch match, KumiteActionDto action, DateTime utcNow, bool isChiefInstructor = false);
}
