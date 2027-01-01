using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Tournaments;
using SenseiDesk.API.Hubs;

namespace SenseiDesk.API.Services;

/// <summary>
/// Manages tournaments, divisions, guest/student entries, bracket generation, and live SignalR scoring.
/// </summary>
public class TournamentService(
    AppDbContext dbContext,
    IWkfScoringService wkfScoringService,
    IHubContext<TournamentHub> hubContext,
    ILogger<TournamentService> logger) : ITournamentService
{
    public async Task<IReadOnlyList<TournamentDto>> GetTournamentsAsync(CancellationToken cancellationToken = default)
    {
        return await dbContext.Tournaments
            .AsNoTracking()
            .OrderByDescending(t => t.TournamentDate)
            .ThenByDescending(t => t.Id)
            .Select(t => new TournamentDto(
                t.Id,
                t.Name,
                t.TournamentDate,
                t.Location,
                t.Status,
                t.CreatedByUserId,
                t.CreatedAt,
                t.Divisions.Count))
            .ToListAsync(cancellationToken);
    }

    public async Task<TournamentDetailDto?> GetTournamentByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        return await dbContext.Tournaments
            .AsNoTracking()
            .Where(t => t.Id == id)
            .Select(t => new TournamentDetailDto(
                t.Id,
                t.Name,
                t.TournamentDate,
                t.Location,
                t.Status,
                t.CreatedByUserId,
                t.CreatedAt,
                t.Divisions
                    .OrderBy(d => d.Id)
                    .Select(d => new TournamentDivisionDto(
                        d.Id,
                        d.TournamentId,
                        d.Name,
                        d.EventType,
                        d.Gender,
                        d.MinAge,
                        d.MaxAge,
                        d.MinWeightKg,
                        d.MaxWeightKg,
                        d.BeltCategory,
                        d.Entries.Count,
                        d.KumiteMatches.Count,
                        d.KataPerformances.Count))
                    .ToList()))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<TournamentDivisionDetailDto?> GetDivisionByIdAsync(
        int divisionId,
        bool includeAllPii = false,
        IReadOnlyCollection<Guid>? allowedStudentBranchIds = null,
        CancellationToken cancellationToken = default)
    {
        var division = await dbContext.TournamentDivisions
            .AsNoTracking()
            .AsSplitQuery()
            .Include(d => d.Tournament)
            .Include(d => d.Entries)
                .ThenInclude(e => e.Student)
            .Include(d => d.KataPerformances)
                .ThenInclude(k => k.Entry)
            .Include(d => d.KumiteMatches)
            .FirstOrDefaultAsync(d => d.Id == divisionId, cancellationToken);

        if (division is null)
        {
            return null;
        }

        var entries = division.Entries
            .OrderBy(e => e.SeedNumber ?? int.MaxValue)
            .ThenBy(e => e.Id)
            .Select(e =>
            {
                var includeEntryPii = includeAllPii ||
                    (allowedStudentBranchIds is not null &&
                     e.StudentId.HasValue &&
                     e.Student is not null &&
                     allowedStudentBranchIds.Contains(e.Student.BranchId));
                return MapEntryDto(e, includeEntryPii);
            })
            .ToList();

        var kataPerformances = division.KataPerformances
            .OrderBy(k => k.Rank ?? int.MaxValue)
            .ThenBy(k => k.Id)
            .Select(k => MapKataDto(k, k.Entry))
            .ToList();

        var kumiteMatches = division.KumiteMatches
            .OrderBy(m => m.RoundNumber)
            .ThenBy(m => m.MatchNumber)
            .Select(MapKumiteDto)
            .ToList();

        return new TournamentDivisionDetailDto(
            division.Id,
            division.TournamentId,
            division.Tournament.Name,
            division.Name,
            division.EventType,
            division.Gender,
            division.MinAge,
            division.MaxAge,
            division.MinWeightKg,
            division.MaxWeightKg,
            division.BeltCategory,
            entries,
            kataPerformances,
            kumiteMatches);
    }

    public async Task<TournamentDto> CreateTournamentAsync(
        Guid createdByUserId,
        CreateTournamentDto dto,
        CancellationToken cancellationToken = default)
    {
        var tournament = new Tournament
        {
            Name = dto.Name.Trim(),
            TournamentDate = dto.TournamentDate,
            Location = dto.Location.Trim(),
            Status = TournamentStatuses.Draft,
            CreatedByUserId = createdByUserId,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.Tournaments.Add(tournament);
        await dbContext.SaveChangesAsync(cancellationToken);

        return MapTournamentDto(tournament, 0);
    }

    public async Task<(TournamentDto? Tournament, bool NotFound, string? Error)> UpdateTournamentAsync(
        int id,
        UpdateTournamentDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!TournamentStatuses.IsValid(dto.Status))
        {
            return (null, false, "Status must be Draft, Live, or Completed.");
        }

        var tournament = await dbContext.Tournaments
            .Include(t => t.Divisions)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (tournament is null)
        {
            return (null, true, null);
        }

        tournament.Name = dto.Name.Trim();
        tournament.TournamentDate = dto.TournamentDate;
        tournament.Location = dto.Location.Trim();
        tournament.Status = dto.Status;

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapTournamentDto(tournament, tournament.Divisions.Count), false, null);
    }

    public async Task<(bool NotFound, bool Conflict, string? Error)> DeleteTournamentAsync(
        int id,
        CancellationToken cancellationToken = default)
    {
        var tournament = await dbContext.Tournaments
            .AsSplitQuery()
            .Include(t => t.Divisions)
                .ThenInclude(d => d.KumiteMatches)
            .Include(t => t.Divisions)
                .ThenInclude(d => d.KataPerformances)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (tournament is null)
        {
            return (true, false, null);
        }

        var hasActiveOrCompleted = tournament.Divisions.Any(d =>
            d.KumiteMatches.Any(m => m.Status is KumiteMatchStatuses.Live or KumiteMatchStatuses.Completed) ||
            d.KataPerformances.Any(p => p.Status is KataPerformanceStatuses.Live or KataPerformanceStatuses.Completed));

        if (hasActiveOrCompleted)
        {
            return (false, true, "Cannot delete a tournament with Live or Completed matches or Kata performances.");
        }

        dbContext.Tournaments.Remove(tournament);
        await dbContext.SaveChangesAsync(cancellationToken);
        return (false, false, null);
    }

    public async Task<(TournamentDivisionDto? Division, bool NotFound, string? Error)> CreateDivisionAsync(
        int tournamentId,
        CreateDivisionDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!TournamentEventTypes.IsValid(dto.EventType))
        {
            return (null, false, "EventType must be Kata or Kumite.");
        }

        var tournamentExists = await dbContext.Tournaments
            .AnyAsync(t => t.Id == tournamentId, cancellationToken);

        if (!tournamentExists)
        {
            return (null, true, null);
        }

        var division = new TournamentDivision
        {
            TournamentId = tournamentId,
            Name = dto.Name.Trim(),
            EventType = dto.EventType,
            Gender = string.IsNullOrWhiteSpace(dto.Gender) ? "Mixed" : dto.Gender.Trim(),
            MinAge = dto.MinAge,
            MaxAge = dto.MaxAge,
            MinWeightKg = dto.MinWeightKg,
            MaxWeightKg = dto.MaxWeightKg,
            BeltCategory = dto.BeltCategory?.Trim()
        };

        dbContext.TournamentDivisions.Add(division);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapDivisionDto(division, 0, 0, 0), false, null);
    }

    public async Task<(TournamentDivisionDto? Division, bool NotFound, bool Conflict, string? Error)> UpdateDivisionAsync(
        int divisionId,
        UpdateDivisionDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!TournamentEventTypes.IsValid(dto.EventType))
        {
            return (null, false, false, "EventType must be Kata or Kumite.");
        }

        var division = await dbContext.TournamentDivisions
            .AsSplitQuery()
            .Include(d => d.Entries)
            .Include(d => d.KumiteMatches)
            .Include(d => d.KataPerformances)
            .FirstOrDefaultAsync(d => d.Id == divisionId, cancellationToken);

        if (division is null)
        {
            return (null, true, false, null);
        }

        if (division.EventType != dto.EventType &&
            (division.KumiteMatches.Count > 0 || division.KataPerformances.Count > 0))
        {
            return (null, false, true, "Cannot change EventType after matches or Kata performances have been generated.");
        }

        division.Name = dto.Name.Trim();
        division.EventType = dto.EventType;
        division.Gender = string.IsNullOrWhiteSpace(dto.Gender) ? "Mixed" : dto.Gender.Trim();
        division.MinAge = dto.MinAge;
        division.MaxAge = dto.MaxAge;
        division.MinWeightKg = dto.MinWeightKg;
        division.MaxWeightKg = dto.MaxWeightKg;
        division.BeltCategory = dto.BeltCategory?.Trim();

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapDivisionDto(
            division,
            division.Entries.Count,
            division.KumiteMatches.Count,
            division.KataPerformances.Count), false, false, null);
    }

    public async Task<(bool NotFound, bool Conflict, string? Error)> DeleteDivisionAsync(
        int divisionId,
        CancellationToken cancellationToken = default)
    {
        var division = await dbContext.TournamentDivisions
            .AsSplitQuery()
            .Include(d => d.KumiteMatches)
            .Include(d => d.KataPerformances)
            .FirstOrDefaultAsync(d => d.Id == divisionId, cancellationToken);

        if (division is null)
        {
            return (true, false, null);
        }

        if (division.KumiteMatches.Any(m => m.Status is KumiteMatchStatuses.Live or KumiteMatchStatuses.Completed) ||
            division.KataPerformances.Any(p => p.Status is KataPerformanceStatuses.Live or KataPerformanceStatuses.Completed))
        {
            return (false, true, "Cannot delete a division with Live or Completed matches or Kata performances.");
        }

        dbContext.TournamentDivisions.Remove(division);
        await dbContext.SaveChangesAsync(cancellationToken);
        return (false, false, null);
    }

    public async Task<(TournamentEntryDto? Entry, bool NotFound, bool Conflict, string? Error)> AddEntryAsync(
        int divisionId,
        CreateEntryDto dto,
        CancellationToken cancellationToken = default)
    {
        var division = await dbContext.TournamentDivisions
            .Include(d => d.Tournament)
            .FirstOrDefaultAsync(d => d.Id == divisionId, cancellationToken);

        if (division is null)
        {
            return (null, true, false, null);
        }

        if (division.Tournament.Status == TournamentStatuses.Completed)
        {
            return (null, false, true, "Cannot add entries to a completed tournament.");
        }

        var nextSeed = dto.SeedNumber ?? ((await dbContext.TournamentEntries
            .Where(e => e.DivisionId == divisionId)
            .MaxAsync(e => (int?)e.SeedNumber, cancellationToken)) ?? 0) + 1;

        TournamentEntry entry;

        if (dto.StudentId.HasValue)
        {
            var student = await dbContext.Students
                .AsNoTracking()
                .Include(s => s.Branch)
                .Include(s => s.CurrentBeltRank)
                .FirstOrDefaultAsync(s => s.Id == dto.StudentId.Value, cancellationToken);

            if (student is null)
            {
                return (null, false, false, $"Student '{dto.StudentId.Value}' was not found.");
            }

            var duplicate = await dbContext.TournamentEntries
                .AnyAsync(e => e.DivisionId == divisionId && e.StudentId == student.Id, cancellationToken);
            if (duplicate)
            {
                return (null, false, true, "This student is already registered in this division.");
            }

            var refDate = division.Tournament.TournamentDate;
            var age = refDate.Year - student.DateOfBirth.Year;
            if (student.DateOfBirth > refDate.AddYears(-age))
            {
                age--;
            }

            entry = new TournamentEntry
            {
                DivisionId = divisionId,
                StudentId = student.Id,
                CompetitorName = student.FullName,
                ClubOrDojoName = student.Branch.Name,
                Age = Math.Max(0, age),
                WeightKg = student.WeightKg,
                Gender = student.Gender,
                BeltName = student.CurrentBeltRank.Name,
                SeedNumber = nextSeed
            };
        }
        else
        {
            if (string.IsNullOrWhiteSpace(dto.CompetitorName) || string.IsNullOrWhiteSpace(dto.ClubOrDojoName))
            {
                return (null, false, false, "CompetitorName and ClubOrDojoName are required for guest competitors.");
            }

            entry = new TournamentEntry
            {
                DivisionId = divisionId,
                StudentId = null,
                CompetitorName = dto.CompetitorName.Trim(),
                ClubOrDojoName = dto.ClubOrDojoName.Trim(),
                Age = dto.Age,
                WeightKg = dto.WeightKg,
                Gender = dto.Gender?.Trim(),
                BeltName = dto.BeltName?.Trim(),
                SeedNumber = nextSeed
            };
        }

        dbContext.TournamentEntries.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapEntryDto(entry, includePii: true), false, false, null);
    }

    public async Task<(TournamentEntryDto? Entry, bool NotFound, bool Conflict, string? Error)> UpdateEntryAsync(
        int entryId,
        UpdateEntryDto dto,
        CancellationToken cancellationToken = default)
    {
        var entry = await dbContext.TournamentEntries
            .Include(e => e.Division)
                .ThenInclude(d => d.Tournament)
            .FirstOrDefaultAsync(e => e.Id == entryId, cancellationToken);

        if (entry is null)
        {
            return (null, true, false, null);
        }

        if (entry.Division.Tournament.Status == TournamentStatuses.Completed)
        {
            return (null, false, true, "Cannot modify entries in a completed tournament.");
        }

        var trimmedName = dto.CompetitorName.Trim();
        var nameChanged = !string.Equals(entry.CompetitorName, trimmedName, StringComparison.Ordinal);

        entry.CompetitorName = trimmedName;
        entry.ClubOrDojoName = dto.ClubOrDojoName.Trim();
        entry.Age = dto.Age;
        entry.WeightKg = dto.WeightKg;
        entry.Gender = dto.Gender?.Trim();
        entry.BeltName = dto.BeltName?.Trim();
        entry.SeedNumber = dto.SeedNumber;

        if (nameChanged)
        {
            var linkedMatches = await dbContext.KumiteMatches
                .Where(m => m.AkaEntryId == entryId || m.AoEntryId == entryId)
                .ToListAsync(cancellationToken);

            foreach (var match in linkedMatches)
            {
                if (match.AkaEntryId == entryId) match.AkaName = trimmedName;
                if (match.AoEntryId == entryId) match.AoName = trimmedName;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapEntryDto(entry, includePii: true), false, false, null);
    }

    public async Task<(bool NotFound, bool Conflict, string? Error)> DeleteEntryAsync(
        int entryId,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var entry = await dbContext.TournamentEntries
            .Include(e => e.Division)
                .ThenInclude(d => d.Tournament)
            .FirstOrDefaultAsync(e => e.Id == entryId, cancellationToken);

        if (entry is null)
        {
            return (true, false, null);
        }

        if (entry.Division.Tournament.Status == TournamentStatuses.Completed)
        {
            return (false, true, "Cannot delete entries from a completed tournament.");
        }

        var hasActiveOrCompletedMatch = await dbContext.KumiteMatches
            .AnyAsync(m =>
                (m.AkaEntryId == entryId || m.AoEntryId == entryId) &&
                (m.Status == KumiteMatchStatuses.Live || m.Status == KumiteMatchStatuses.Completed),
                cancellationToken);

        var hasActiveOrCompletedKata = await dbContext.KataPerformances
            .AnyAsync(p =>
                p.EntryId == entryId &&
                (p.Status == KataPerformanceStatuses.Live || p.Status == KataPerformanceStatuses.Completed),
                cancellationToken);

        if (hasActiveOrCompletedMatch || hasActiveOrCompletedKata)
        {
            return (false, true, "Cannot delete an entry with Live or Completed matches or Kata performances.");
        }

        var divisionId = entry.DivisionId;
        var isKataDivision = entry.Division.EventType == TournamentEventTypes.Kata;

        if (isKataDivision)
        {
            await AcquireDivisionLockAsync(divisionId, cancellationToken);
        }

        dbContext.TournamentEntries.Remove(entry);
        await dbContext.SaveChangesAsync(cancellationToken);

        if (isKataDivision)
        {
            var remaining = await dbContext.KataPerformances
                .Where(k => k.DivisionId == divisionId)
                .ToListAsync(cancellationToken);

            wkfScoringService.RankKataPerformances(remaining);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        return (false, false, null);
    }

    public async Task<(GenerateBracketResultDto? Result, bool NotFound, bool Conflict, string? Error)> GenerateBracketAsync(
        int divisionId,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await AcquireDivisionLockAsync(divisionId, cancellationToken);

        var division = await dbContext.TournamentDivisions
            .AsSplitQuery()
            .Include(d => d.Tournament)
            .Include(d => d.Entries)
            .Include(d => d.KumiteMatches)
            .Include(d => d.KataPerformances)
            .FirstOrDefaultAsync(d => d.Id == divisionId, cancellationToken);

        if (division is null)
        {
            return (null, true, false, null);
        }

        if (division.Tournament.Status == TournamentStatuses.Completed)
        {
            return (null, false, true, "Cannot generate or regenerate brackets for a completed tournament.");
        }

        var orderedEntries = division.Entries
            .OrderBy(e => e.SeedNumber ?? int.MaxValue)
            .ThenBy(e => e.Id)
            .ToList();

        if (division.EventType == TournamentEventTypes.Kata)
        {
            if (orderedEntries.Count == 0)
            {
                return (null, false, false, "At least 1 entry is required to generate a Kata lineup.");
            }

            if (division.KataPerformances.Any(p =>
                p.Status == KataPerformanceStatuses.Live || p.Status == KataPerformanceStatuses.Completed))
            {
                return (null, false, true, "Cannot regenerate Kata lineup while performances are Live or Completed.");
            }

            dbContext.KataPerformances.RemoveRange(division.KataPerformances);

            var performances = orderedEntries
                .Select(e => new KataPerformance
                {
                    DivisionId = divisionId,
                    EntryId = e.Id,
                    KataName = "TBD",
                    Status = KataPerformanceStatuses.Pending,
                    UpdatedAt = DateTime.UtcNow
                })
                .ToList();

            dbContext.KataPerformances.AddRange(performances);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            var entryLookup = orderedEntries.ToDictionary(e => e.Id);
            var perfDtos = performances
                .Select(p => MapKataDto(p, entryLookup[p.EntryId]))
                .ToList();

            return (new GenerateBracketResultDto(
                divisionId,
                division.EventType,
                orderedEntries.Count,
                perfDtos.Count,
                0,
                [],
                perfDtos), false, false, null);
        }

        // Kumite single-elimination Round 1 bracket with byes.
        if (orderedEntries.Count < 2)
        {
            return (null, false, false, "At least 2 entries are required to generate a Kumite bracket.");
        }

        if (division.KumiteMatches.Any(m =>
            m.Status == KumiteMatchStatuses.Live || m.Status == KumiteMatchStatuses.Completed))
        {
            return (null, false, true, "Cannot regenerate Kumite bracket while matches are Live or Completed.");
        }

        dbContext.KumiteMatches.RemoveRange(division.KumiteMatches);

        var n = orderedEntries.Count;
        var nextPowerOfTwo = 1 << (int)Math.Ceiling(Math.Log2(n));
        var byeCount = nextPowerOfTwo - n;

        // Top-seeded `byeCount` competitors receive Round 1 byes; pair the remaining competitors.
        var round1Pool = orderedEntries.Skip(byeCount).ToList();
        var matches = new List<KumiteMatch>();
        var matchNumber = 1;

        for (var i = 0; i + 1 < round1Pool.Count; i += 2)
        {
            var aka = round1Pool[i];
            var ao = round1Pool[i + 1];

            matches.Add(new KumiteMatch
            {
                DivisionId = divisionId,
                RoundNumber = 1,
                MatchNumber = matchNumber++,
                AkaEntryId = aka.Id,
                AoEntryId = ao.Id,
                AkaName = aka.CompetitorName,
                AoName = ao.CompetitorName,
                DurationSeconds = 120,
                RemainingSeconds = 120,
                Status = KumiteMatchStatuses.Scheduled,
                UpdatedAt = DateTime.UtcNow
            });
        }

        dbContext.KumiteMatches.AddRange(matches);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var matchDtos = matches.Select(MapKumiteDto).ToList();
        return (new GenerateBracketResultDto(
            divisionId,
            division.EventType,
            n,
            matchDtos.Count,
            byeCount,
            matchDtos,
            []), false, false, null);
    }

    public async Task<KumiteMatchDto> CreateQuickKumiteAsync(
        QuickKumiteDto dto,
        CancellationToken cancellationToken = default)
    {
        var match = new KumiteMatch
        {
            DivisionId = null,
            RoundNumber = 1,
            MatchNumber = 1,
            AkaName = dto.AkaName.Trim(),
            AoName = dto.AoName.Trim(),
            DurationSeconds = dto.DurationSeconds,
            RemainingSeconds = dto.DurationSeconds,
            Status = KumiteMatchStatuses.Scheduled,
            UpdatedAt = DateTime.UtcNow
        };

        dbContext.KumiteMatches.Add(match);
        await dbContext.SaveChangesAsync(cancellationToken);

        return MapKumiteDto(match);
    }

    public async Task<(IReadOnlyList<KataPerformanceDto>? Leaderboard, bool NotFound, bool Conflict, string? Error)> ScoreKataAsync(
        int performanceId,
        KataScoreRequestDto dto,
        CallerScope caller,
        CancellationToken cancellationToken = default)
    {
        var meta = await dbContext.KataPerformances
            .AsNoTracking()
            .Where(k => k.Id == performanceId)
            .Select(k => new { k.DivisionId, TournamentStatus = k.Division.Tournament.Status })
            .FirstOrDefaultAsync(cancellationToken);

        if (meta is null)
        {
            return (null, true, false, null);
        }

        if (meta.TournamentStatus == TournamentStatuses.Completed)
        {
            return (null, false, true, "Cannot score Kata performances in a completed tournament.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await AcquireDivisionLockAsync(meta.DivisionId, cancellationToken);

        var performance = await dbContext.KataPerformances
            .Include(k => k.Entry)
            .FirstOrDefaultAsync(k => k.Id == performanceId, cancellationToken);

        if (performance is null)
        {
            return (null, true, false, null);
        }

        WkfKataResult calculated;
        try
        {
            calculated = wkfScoringService.CalculateKataScore([
                dto.Judge1Score,
                dto.Judge2Score,
                dto.Judge3Score,
                dto.Judge4Score,
                dto.Judge5Score
            ]);
        }
        catch (ArgumentException ex)
        {
            return (null, false, false, ex.Message);
        }

        var wasCompleted = performance.Status == KataPerformanceStatuses.Completed;

        if (!string.IsNullOrWhiteSpace(dto.KataName))
        {
            performance.KataName = dto.KataName.Trim();
        }

        performance.Judge1Score = dto.Judge1Score;
        performance.Judge2Score = dto.Judge2Score;
        performance.Judge3Score = dto.Judge3Score;
        performance.Judge4Score = dto.Judge4Score;
        performance.Judge5Score = dto.Judge5Score;
        performance.DroppedLow = calculated.DroppedLow;
        performance.DroppedHigh = calculated.DroppedHigh;
        performance.FinalScore = calculated.FinalScore;
        performance.Status = KataPerformanceStatuses.Completed;
        performance.UpdatedAt = DateTime.UtcNow;

        var divisionPerformances = await dbContext.KataPerformances
            .Include(k => k.Entry)
            .Where(k => k.DivisionId == performance.DivisionId)
            .ToListAsync(cancellationToken);

        wkfScoringService.RankKataPerformances(divisionPerformances);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        if (wasCompleted)
        {
            logger.LogWarning(
                "Audit: Completed KataPerformance {PerformanceId} rescored by user {UserId} (new final score: {FinalScore}).",
                performance.Id,
                caller.UserId,
                performance.FinalScore);
        }

        var leaderboard = divisionPerformances
            .OrderBy(k => k.Rank ?? int.MaxValue)
            .ThenBy(k => k.Id)
            .Select(k => MapKataDto(k, k.Entry))
            .ToList();

        await hubContext.Clients
            .Group($"division-{performance.DivisionId}")
            .SendAsync("KataLeaderboardUpdated", leaderboard, cancellationToken);

        return (leaderboard, false, false, null);
    }

    public async Task<KumiteMatchDto?> GetKumiteMatchAsync(int matchId, CancellationToken cancellationToken = default)
    {
        var match = await dbContext.KumiteMatches
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Id == matchId, cancellationToken);

        return match is null ? null : MapKumiteDto(match);
    }

    public async Task<(KumiteMatchDto? Match, bool NotFound, bool Conflict, string? Error)> ApplyKumiteActionAsync(
        int matchId,
        KumiteActionDto dto,
        CallerScope caller,
        CancellationToken cancellationToken = default)
    {
        var meta = await dbContext.KumiteMatches
            .AsNoTracking()
            .Where(m => m.Id == matchId)
            .Select(m => new
            {
                m.DivisionId,
                TournamentStatus = m.Division != null ? m.Division.Tournament.Status : null
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (meta is null)
        {
            return (null, true, false, null);
        }

        if (meta.TournamentStatus == TournamentStatuses.Completed)
        {
            return (null, false, true, "Cannot modify Kumite matches in a completed tournament.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        if (meta.DivisionId.HasValue)
        {
            await AcquireDivisionLockAsync(meta.DivisionId.Value, cancellationToken);
        }

        var match = await dbContext.KumiteMatches
            .FirstOrDefaultAsync(m => m.Id == matchId, cancellationToken);

        if (match is null)
        {
            return (null, true, false, null);
        }

        var wasCompleted = match.Status == KumiteMatchStatuses.Completed;
        var error = wkfScoringService.ApplyKumiteAction(match, dto, DateTime.UtcNow, caller.IsAdmin);
        if (error is not null)
        {
            return (null, false, false, error);
        }

        // Persist match state to PostgreSQL before broadcasting via SignalR.
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        if (wasCompleted && string.Equals(dto.Action?.Trim(), "resetall", StringComparison.OrdinalIgnoreCase))
        {
            logger.LogWarning(
                "Audit: Completed KumiteMatch {MatchId} reset via ResetAll by user {UserId}.",
                match.Id,
                caller.UserId);
        }

        var resultDto = MapKumiteDto(match);

        await hubContext.Clients
            .Group($"match-{match.Id}")
            .SendAsync("KumiteStateUpdated", resultDto, cancellationToken);

        return (resultDto, false, false, null);
    }

    private Task AcquireDivisionLockAsync(int divisionId, CancellationToken cancellationToken)
    {
        var lockKey = 2_000_000_000L + divisionId;
        return dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock({lockKey});",
            cancellationToken);
    }

    private static TournamentDto MapTournamentDto(Tournament t, int divisionsCount) =>
        new(
            t.Id,
            t.Name,
            t.TournamentDate,
            t.Location,
            t.Status,
            t.CreatedByUserId,
            t.CreatedAt,
            divisionsCount);

    private static TournamentDivisionDto MapDivisionDto(
        TournamentDivision d,
        int entriesCount,
        int matchesCount,
        int kataCount) =>
        new(
            d.Id,
            d.TournamentId,
            d.Name,
            d.EventType,
            d.Gender,
            d.MinAge,
            d.MaxAge,
            d.MinWeightKg,
            d.MaxWeightKg,
            d.BeltCategory,
            entriesCount,
            matchesCount,
            kataCount);

    private static TournamentEntryDto MapEntryDto(TournamentEntry e, bool includePii = false) =>
        new(
            e.Id,
            e.DivisionId,
            includePii ? e.StudentId : null,
            e.CompetitorName,
            e.ClubOrDojoName,
            includePii ? e.Age : null,
            includePii ? e.WeightKg : null,
            e.Gender,
            e.BeltName,
            e.SeedNumber);

    private static KataPerformanceDto MapKataDto(KataPerformance k, TournamentEntry entry) =>
        new(
            k.Id,
            k.DivisionId,
            k.EntryId,
            entry.CompetitorName,
            entry.ClubOrDojoName,
            k.KataName,
            k.Judge1Score,
            k.Judge2Score,
            k.Judge3Score,
            k.Judge4Score,
            k.Judge5Score,
            k.DroppedHigh,
            k.DroppedLow,
            k.FinalScore,
            k.Rank,
            k.Status,
            k.UpdatedAt);

    private static KumiteMatchDto MapKumiteDto(KumiteMatch m) =>
        new(
            m.Id,
            m.DivisionId,
            m.RoundNumber,
            m.MatchNumber,
            m.AkaEntryId,
            m.AoEntryId,
            m.AkaName,
            m.AoName,
            m.AkaScore,
            m.AoScore,
            m.AkaSenshu,
            m.AoSenshu,
            m.AkaPenalties,
            m.AoPenalties,
            m.DurationSeconds,
            m.RemainingSeconds,
            m.IsTimerRunning,
            m.TimerStartedAtUtc,
            m.Status,
            m.WinnerSide,
            m.MercyRuleTriggered,
            m.UpdatedAt);
}
