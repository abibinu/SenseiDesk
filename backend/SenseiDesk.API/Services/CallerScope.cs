using System.Security.Claims;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Services;

/// <summary>
/// Represents the authenticated caller's identity and branch-scoping context extracted from JWT claims.
/// </summary>
public sealed record CallerScope(Guid UserId, bool IsAdmin, Guid? AssignedBranchId);

public static class ClaimsPrincipalExtensions
{
    public static CallerScope GetCallerScope(this ClaimsPrincipal user)
    {
        var userIdRaw = user.FindFirstValue(ClaimTypes.NameIdentifier);
        _ = Guid.TryParse(userIdRaw, out var userId);

        var role = user.FindFirstValue(ClaimTypes.Role);
        var isAdmin = role is UserRoles.ChiefInstructor or "Admin";

        var branchRaw = user.FindFirstValue("branchId");
        Guid? assignedBranchId = Guid.TryParse(branchRaw, out var parsedBranch) ? parsedBranch : null;

        return new CallerScope(userId, isAdmin, assignedBranchId);
    }
}
