using System.Security.Claims;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Services;

/// <summary>
/// Represents the authenticated caller's identity and branch-scoping context extracted from JWT claims.
/// </summary>
public sealed record CallerScope(
    Guid UserId,
    bool IsAdmin,
    IReadOnlyList<Guid> AssignedBranchIds,
    Guid? StudentId = null)
{
    public bool IsStudent => StudentId.HasValue;

    public bool HasBranchAccess(Guid branchId) =>
        IsAdmin || AssignedBranchIds.Contains(branchId);

    public bool HasStudentAccess(Guid studentId, Guid branchId) =>
        IsStudent ? StudentId == studentId : HasBranchAccess(branchId);
}

public static class ClaimsPrincipalExtensions
{
    public static CallerScope GetCallerScope(this ClaimsPrincipal user)
    {
        var userIdRaw = user.FindFirstValue(ClaimTypes.NameIdentifier);
        _ = Guid.TryParse(userIdRaw, out var userId);

        var role = user.FindFirstValue(ClaimTypes.Role);
        var isAdmin = role is UserRoles.ChiefInstructor or "Admin";

        var studentIdRaw = user.FindFirstValue("studentId");
        Guid? studentId = Guid.TryParse(studentIdRaw, out var parsedStudentId) && parsedStudentId != Guid.Empty
            ? parsedStudentId
            : null;

        var assignedBranchIds = user.FindAll("branchId")
            .Select(c => Guid.TryParse(c.Value, out var id) ? id : Guid.Empty)
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToList();

        return new CallerScope(userId, isAdmin, assignedBranchIds, studentId);
    }
}
