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
/// Resolves the caller's identity and live branch assignments from PostgreSQL so
/// branch additions or removals take effect immediately without requiring re-login.
/// </summary>
public class CallerScopeService(AppDbContext dbContext) : ICallerScopeService
{
    public async Task<CallerScope> ResolveAsync(ClaimsPrincipal user, CancellationToken cancellationToken = default)
    {
        var baseScope = user.GetCallerScope();
        if (baseScope.IsAdmin || baseScope.UserId == Guid.Empty)
        {
            return baseScope;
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

        var isAdmin = dbUser.Role is UserRoles.ChiefInstructor or "Admin";
        var branchIds = dbUser.AssignedIds
            .Concat(dbUser.BranchId.HasValue ? [dbUser.BranchId.Value] : [])
            .Concat(dbUser.StudentBranchId.HasValue ? [dbUser.StudentBranchId.Value] : [])
            .Distinct()
            .ToList();

        return new CallerScope(baseScope.UserId, isAdmin, branchIds, dbUser.StudentId);
    }
}
