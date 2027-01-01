using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Hubs;

/// <summary>
/// SignalR hub for real-time Kumite scoreboard and Kata leaderboard broadcasts.
/// </summary>
public class TournamentHub(AppDbContext dbContext) : Hub
{
    private const int MaxGroupsPerConnection = 10;
    private static readonly ConcurrentDictionary<string, HashSet<string>> ConnectionGroups = new();

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        ConnectionGroups.TryRemove(Context.ConnectionId, out _);
        return base.OnDisconnectedAsync(exception);
    }

    public async Task JoinMatchGroup(int matchId)
    {
        var match = await dbContext.KumiteMatches
            .AsNoTracking()
            .Where(m => m.Id == matchId)
            .Select(m => new { m.Status })
            .FirstOrDefaultAsync(Context.ConnectionAborted);

        if (match is null)
        {
            throw new HubException($"Match '{matchId}' was not found.");
        }

        if (!IsAuthorizedStaff() && match.Status != KumiteMatchStatuses.Live)
        {
            throw new HubException("Unauthenticated clients may only join live matches.");
        }

        var groupName = $"match-{matchId}";
        TrackGroupJoin(groupName);
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
    }

    public async Task LeaveMatchGroup(int matchId)
    {
        var groupName = $"match-{matchId}";
        UntrackGroup(groupName);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
    }

    public async Task JoinDivisionGroup(int divisionId)
    {
        var division = await dbContext.TournamentDivisions
            .AsNoTracking()
            .Where(d => d.Id == divisionId)
            .Select(d => new { TournamentStatus = d.Tournament.Status })
            .FirstOrDefaultAsync(Context.ConnectionAborted);

        if (division is null)
        {
            throw new HubException($"Division '{divisionId}' was not found.");
        }

        if (!IsAuthorizedStaff() && division.TournamentStatus != TournamentStatuses.Live)
        {
            throw new HubException("Unauthenticated clients may only join divisions of a live tournament.");
        }

        var groupName = $"division-{divisionId}";
        TrackGroupJoin(groupName);
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
    }

    public async Task LeaveDivisionGroup(int divisionId)
    {
        var groupName = $"division-{divisionId}";
        UntrackGroup(groupName);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
    }

    private bool IsAuthorizedStaff() =>
        Context.User?.Identity?.IsAuthenticated == true &&
        (Context.User.IsInRole(UserRoles.ChiefInstructor) || Context.User.IsInRole(UserRoles.Judge));

    private void TrackGroupJoin(string groupName)
    {
        var groups = ConnectionGroups.GetOrAdd(Context.ConnectionId, _ => new HashSet<string>(StringComparer.Ordinal));
        lock (groups)
        {
            if (groups.Contains(groupName))
            {
                return;
            }

            if (groups.Count >= MaxGroupsPerConnection)
            {
                throw new HubException($"Maximum of {MaxGroupsPerConnection} concurrent groups per connection exceeded.");
            }

            groups.Add(groupName);
        }
    }

    private void UntrackGroup(string groupName)
    {
        if (!ConnectionGroups.TryGetValue(Context.ConnectionId, out var groups))
        {
            return;
        }

        lock (groups)
        {
            groups.Remove(groupName);
        }
    }
}
