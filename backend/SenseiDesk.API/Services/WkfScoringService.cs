using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Tournaments;

namespace SenseiDesk.API.Services;

/// <summary>
/// Pure WKF Kata and Kumite scoring rules engine.
/// </summary>
public class WkfScoringService : IWkfScoringService
{
    public WkfKataResult CalculateKataScore(IReadOnlyList<decimal> scores)
    {
        if (scores is null || scores.Count != 5)
        {
            throw new ArgumentException("Exactly 5 judge scores are required.", nameof(scores));
        }

        foreach (var score in scores)
        {
            if (score < 5.0m || score > 10.0m)
            {
                throw new ArgumentOutOfRangeException(
                    nameof(scores),
                    $"Judge score {score} must be between 5.0 and 10.0.");
            }

            if (score * 10m != Math.Truncate(score * 10m))
            {
                throw new ArgumentException(
                    $"Judge score {score} must be in 0.1 increments.",
                    nameof(scores));
            }
        }

        // Sort ascending so index 0 is lowest and index 4 is highest.
        var sorted = scores.OrderBy(s => s).ToArray();
        var droppedLow = Math.Round(sorted[0], 1, MidpointRounding.AwayFromZero);
        var droppedHigh = Math.Round(sorted[4], 1, MidpointRounding.AwayFromZero);
        var finalScore = Math.Round(sorted[1] + sorted[2] + sorted[3], 1, MidpointRounding.AwayFromZero);

        return new WkfKataResult(finalScore, droppedLow, droppedHigh);
    }

    public void RankKataPerformances(IList<KataPerformance> performances)
    {
        // WKF tie-breaker order: FinalScore desc -> DroppedLow desc -> DroppedHigh desc.
        var ordered = performances
            .Where(p => p.FinalScore.HasValue)
            .OrderByDescending(p => p.FinalScore!.Value)
            .ThenByDescending(p => p.DroppedLow ?? 0m)
            .ThenByDescending(p => p.DroppedHigh ?? 0m)
            .ToList();

        var currentRank = 0;
        for (var i = 0; i < ordered.Count; i++)
        {
            var perf = ordered[i];
            if (i == 0)
            {
                currentRank = 1;
            }
            else
            {
                var prev = ordered[i - 1];
                var isExactTie =
                    perf.FinalScore == prev.FinalScore &&
                    perf.DroppedLow == prev.DroppedLow &&
                    perf.DroppedHigh == prev.DroppedHigh;

                if (!isExactTie)
                {
                    currentRank = i + 1;
                }
            }

            perf.Rank = currentRank;
        }
    }

    public string? ApplyKumiteAction(
        KumiteMatch match,
        KumiteActionDto action,
        DateTime utcNow,
        bool isChiefInstructor = false)
    {
        var normalizedAction = action.Action.Trim().ToLowerInvariant();
        var side = action.Side?.Trim().ToLowerInvariant();

        if (match.Status == KumiteMatchStatuses.Completed)
        {
            var isHanteiResolution =
                match.WinnerSide == KumiteWinnerSides.Hantei &&
                normalizedAction is "resolvehantei" or "finish";

            if (normalizedAction != "resetall" && !isHanteiResolution)
            {
                return "Cannot modify a completed match. Use ResetAll to restart it.";
            }
        }

        switch (normalizedAction)
        {
            case "score":
                if (side is not ("aka" or "ao"))
                {
                    return "Side must be 'Aka' or 'Ao' for a Score action.";
                }

                var delta = action.ScoreType?.Trim().ToLowerInvariant() switch
                {
                    "ippon" => 3,
                    "wazaari" or "waza-ari" => 2,
                    "yuko" => 1,
                    "undo" => -1,
                    _ => 0
                };

                if (delta == 0)
                {
                    return "ScoreType must be Ippon, WazaAri, Yuko, or Undo.";
                }

                if (side == "aka")
                {
                    match.AkaScore = Math.Max(0, match.AkaScore + delta);
                }
                else
                {
                    match.AoScore = Math.Max(0, match.AoScore + delta);
                }

                if (match.Status == KumiteMatchStatuses.Scheduled)
                {
                    match.Status = KumiteMatchStatuses.Live;
                }

                if (Math.Abs(match.AkaScore - match.AoScore) >= 8)
                {
                    match.MercyRuleTriggered = true;
                    PauseTimerInternal(match, utcNow);
                    match.Status = KumiteMatchStatuses.Completed;
                    match.WinnerSide = match.AkaScore > match.AoScore
                        ? KumiteWinnerSides.Aka
                        : KumiteWinnerSides.Ao;
                }
                else
                {
                    match.MercyRuleTriggered = false;
                }
                break;

            case "senshu":
                if (side is not ("aka" or "ao"))
                {
                    return "Side must be 'Aka' or 'Ao' for a Senshu action.";
                }

                if (side == "aka")
                {
                    match.AkaSenshu = !match.AkaSenshu;
                    if (match.AkaSenshu) match.AoSenshu = false;
                }
                else
                {
                    match.AoSenshu = !match.AoSenshu;
                    if (match.AoSenshu) match.AkaSenshu = false;
                }

                if (match.Status == KumiteMatchStatuses.Scheduled)
                {
                    match.Status = KumiteMatchStatuses.Live;
                }
                break;

            case "penalty":
                if (side is not ("aka" or "ao"))
                {
                    return "Side must be 'Aka' or 'Ao' for a Penalty action.";
                }

                if (match.Status == KumiteMatchStatuses.Scheduled)
                {
                    match.Status = KumiteMatchStatuses.Live;
                }

                if (side == "aka")
                {
                    match.AkaPenalties = Math.Min(5, match.AkaPenalties + 1);
                    if (match.AkaPenalties >= 5)
                    {
                        PauseTimerInternal(match, utcNow);
                        match.Status = KumiteMatchStatuses.Completed;
                        match.WinnerSide = KumiteWinnerSides.Ao;
                    }
                }
                else
                {
                    match.AoPenalties = Math.Min(5, match.AoPenalties + 1);
                    if (match.AoPenalties >= 5)
                    {
                        PauseTimerInternal(match, utcNow);
                        match.Status = KumiteMatchStatuses.Completed;
                        match.WinnerSide = KumiteWinnerSides.Aka;
                    }
                }
                break;

            case "undopenalty":
                if (side is not ("aka" or "ao"))
                {
                    return "Side must be 'Aka' or 'Ao' for an UndoPenalty action.";
                }

                if (side == "aka")
                {
                    match.AkaPenalties = Math.Max(0, match.AkaPenalties - 1);
                }
                else
                {
                    match.AoPenalties = Math.Max(0, match.AoPenalties - 1);
                }
                break;

            case "timerstart":
                if (match.Status == KumiteMatchStatuses.Completed)
                {
                    return "Cannot start timer on a completed match.";
                }

                if (!match.IsTimerRunning && match.RemainingSeconds > 0)
                {
                    match.IsTimerRunning = true;
                    match.TimerStartedAtUtc = utcNow;
                    match.Status = KumiteMatchStatuses.Live;
                }
                else if (match.RemainingSeconds <= 0)
                {
                    match.IsTimerRunning = false;
                    match.TimerStartedAtUtc = null;
                }
                break;

            case "timerpause":
                PauseTimerInternal(match, utcNow);
                break;

            case "adjustseconds":
                if (!action.DeltaSeconds.HasValue)
                {
                    return "DeltaSeconds is required for AdjustSeconds.";
                }

                var maxSeconds = Math.Max(0, match.DurationSeconds);
                if (match.IsTimerRunning && match.TimerStartedAtUtc.HasValue)
                {
                    var elapsed = Math.Max(0, (int)Math.Floor((utcNow - match.TimerStartedAtUtc.Value).TotalSeconds));
                    var currentRemaining = Math.Max(0, match.RemainingSeconds - elapsed);
                    match.RemainingSeconds = Math.Clamp(currentRemaining + action.DeltaSeconds.Value, 0, maxSeconds);
                    if (match.RemainingSeconds == 0)
                    {
                        match.IsTimerRunning = false;
                        match.TimerStartedAtUtc = null;
                    }
                    else
                    {
                        match.TimerStartedAtUtc = utcNow;
                    }
                }
                else
                {
                    match.RemainingSeconds = Math.Clamp(match.RemainingSeconds + action.DeltaSeconds.Value, 0, maxSeconds);
                }
                break;

            case "timerreset":
                match.IsTimerRunning = false;
                match.TimerStartedAtUtc = null;
                if (action.DurationSeconds.HasValue)
                {
                    match.DurationSeconds = action.DurationSeconds.Value;
                }

                match.RemainingSeconds = match.DurationSeconds;
                var hasActivity =
                    match.Status == KumiteMatchStatuses.Live ||
                    match.AkaScore > 0 ||
                    match.AoScore > 0 ||
                    match.AkaPenalties > 0 ||
                    match.AoPenalties > 0 ||
                    match.AkaSenshu ||
                    match.AoSenshu;

                if (match.Status != KumiteMatchStatuses.Completed)
                {
                    match.Status = hasActivity ? KumiteMatchStatuses.Live : KumiteMatchStatuses.Scheduled;
                }
                break;

            case "resetall":
                match.AkaScore = 0;
                match.AoScore = 0;
                match.AkaSenshu = false;
                match.AoSenshu = false;
                match.AkaPenalties = 0;
                match.AoPenalties = 0;
                match.MercyRuleTriggered = false;
                match.WinnerSide = null;
                match.IsTimerRunning = false;
                match.TimerStartedAtUtc = null;
                if (action.DurationSeconds.HasValue)
                {
                    match.DurationSeconds = action.DurationSeconds.Value;
                }

                match.RemainingSeconds = match.DurationSeconds;
                match.Status = KumiteMatchStatuses.Scheduled;
                break;

            case "resolvehantei":
                if (match.Status != KumiteMatchStatuses.Completed || match.WinnerSide != KumiteWinnerSides.Hantei)
                {
                    return "ResolveHantei is only allowed when a completed match ended in Hantei.";
                }

                if (action.WinnerSide is not (KumiteWinnerSides.Aka or KumiteWinnerSides.Ao))
                {
                    return "WinnerSide must be Aka or Ao when resolving Hantei.";
                }

                match.WinnerSide = action.WinnerSide;
                break;

            case "finish":
                if (!string.IsNullOrWhiteSpace(action.WinnerSide) && !KumiteWinnerSides.IsValid(action.WinnerSide))
                {
                    return "WinnerSide must be Aka, Ao, or Hantei.";
                }

                if (match.Status == KumiteMatchStatuses.Completed && match.WinnerSide == KumiteWinnerSides.Hantei)
                {
                    if (action.WinnerSide is not (KumiteWinnerSides.Aka or KumiteWinnerSides.Ao))
                    {
                        return "WinnerSide must be Aka or Ao when resolving Hantei.";
                    }

                    match.WinnerSide = action.WinnerSide;
                    break;
                }

                var computedWinner = DetermineExpectedWinner(match);
                if (!string.IsNullOrWhiteSpace(action.WinnerSide))
                {
                    if (action.WinnerSide != KumiteWinnerSides.Hantei &&
                        computedWinner is (KumiteWinnerSides.Aka or KumiteWinnerSides.Ao) &&
                        action.WinnerSide != computedWinner &&
                        !isChiefInstructor)
                    {
                        return "Selected WinnerSide does not match the score/Senshu lead. A Chief Instructor override is required.";
                    }

                    match.WinnerSide = action.WinnerSide;
                }
                else
                {
                    match.WinnerSide = computedWinner;
                }

                PauseTimerInternal(match, utcNow);
                match.Status = KumiteMatchStatuses.Completed;
                break;

            default:
                return $"Unknown Kumite action '{action.Action}'.";
        }

        match.UpdatedAt = utcNow;
        return null;
    }

    private static string DetermineExpectedWinner(KumiteMatch match)
    {
        if (match.AkaScore > match.AoScore)
        {
            return KumiteWinnerSides.Aka;
        }

        if (match.AoScore > match.AkaScore)
        {
            return KumiteWinnerSides.Ao;
        }

        if (match.AkaSenshu)
        {
            return KumiteWinnerSides.Aka;
        }

        if (match.AoSenshu)
        {
            return KumiteWinnerSides.Ao;
        }

        return KumiteWinnerSides.Hantei;
    }

    private static void PauseTimerInternal(KumiteMatch match, DateTime utcNow)
    {
        if (!match.IsTimerRunning)
        {
            return;
        }

        if (match.TimerStartedAtUtc.HasValue)
        {
            var elapsed = (int)Math.Floor((utcNow - match.TimerStartedAtUtc.Value).TotalSeconds);
            match.RemainingSeconds = Math.Max(0, match.RemainingSeconds - Math.Max(0, elapsed));
        }

        match.IsTimerRunning = false;
        match.TimerStartedAtUtc = null;
    }
}
