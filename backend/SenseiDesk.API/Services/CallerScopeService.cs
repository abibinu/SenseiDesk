using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Services;

public interface ICallerScopeService
{
    Task<CallerScope> ResolveAsync(ClaimsPrincipal user, CancellationToken cancellationToken = default);
}

/// <summary>
/// Resolves the caller's identity and live branch assignments from PostgreSQL (reusing the
/// per-request scope cached by JwtBearerEvents.OnTokenValidated when available).
/// </summary>
public class CallerScopeService(
    AppDbContext dbContext,
    IHttpContextAccessor httpContextAccessor) : ICallerScopeService
{
    public const string HttpContextItemKey = "SenseiDesk.CallerScope";

    public async Task<CallerScope> ResolveAsync(ClaimsPrincipal user, CancellationToken cancellationToken = default)
    {
        if (httpContextAccessor.HttpContext?.Items.TryGetValue(HttpContextItemKey, out var cached) == true &&
            cached is CallerScope cachedScope)
        {
            return cachedScope;
        }

        var baseScope = user.GetCallerScope();
        if (baseScope.UserId == Guid.Empty)
        {
            return new CallerScope(Guid.Empty, false, [], null);
        }

        var dbUser = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == baseScope.UserId && u.IsActive && (u.Student == null || u.Student.IsActive))
            .Select(u => new
            {
                u.Role,
                u.BranchId,
                u.StudentId,
                StudentBranchId = u.Student != null ? u.Student.BranchId : (Guid?)null,
                AssignedIds = u.InstructorAssignments.Select(a => a.BranchId).ToList()
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (dbUser is null)
        {
            return new CallerScope(baseScope.UserId, false, [], null);
        }

        var resolved = BuildScope(baseScope.UserId, dbUser.Role, dbUser.BranchId, dbUser.StudentId, dbUser.StudentBranchId, dbUser.AssignedIds);
        if (httpContextAccessor.HttpContext is not null)
        {
            httpContextAccessor.HttpContext.Items[HttpContextItemKey] = resolved;
        }

        return resolved;
    }

    public static CallerScope BuildScope(
        Guid userId,
        string role,
        Guid? userBranchId,
        Guid? studentId,
        Guid? studentBranchId,
        IReadOnlyCollection<Guid> assignedBranchIds)
    {
        var isAdmin = role is UserRoles.ChiefInstructor;

        // Students derive branch scope solely from their live Student.BranchId.
        // Orphaned Student accounts (StudentId == null) get no branch, admin, or staff scope.
        if (studentId.HasValue || string.Equals(role, UserRoles.Student, StringComparison.Ordinal))
        {
            var studentBranches = studentId.HasValue && studentBranchId.HasValue
                ? new[] { studentBranchId.Value }
                : [];
            return new CallerScope(userId, false, studentBranches, studentId);
        }

        var branchIds = assignedBranchIds
            .Concat(userBranchId.HasValue ? [userBranchId.Value] : [])
            .Distinct()
            .ToList();

        return new CallerScope(userId, isAdmin, branchIds, null);
    }
}

