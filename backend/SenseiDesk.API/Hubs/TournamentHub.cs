using Microsoft.AspNetCore.SignalR;

namespace SenseiDesk.API.Hubs;

/// <summary>
/// SignalR hub for real-time Kumite scoreboard and Kata leaderboard broadcasts.
/// </summary>
public class TournamentHub : Hub
{
    public Task JoinMatchGroup(int matchId) =>
        Groups.AddToGroupAsync(Context.ConnectionId, $"match-{matchId}");

    public Task LeaveMatchGroup(int matchId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, $"match-{matchId}");

    public Task JoinDivisionGroup(int divisionId) =>
        Groups.AddToGroupAsync(Context.ConnectionId, $"division-{divisionId}");

    public Task LeaveDivisionGroup(int divisionId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, $"division-{divisionId}");
}
