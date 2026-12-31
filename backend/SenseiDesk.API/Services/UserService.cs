using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Users;

namespace SenseiDesk.API.Services;

public class UserService(AppDbContext dbContext) : IUserService
{
    private static bool IsAllowedRole(string role) =>
        role is UserRoles.ChiefInstructor or UserRoles.BranchInstructor or UserRoles.Judge;

    public async Task<IReadOnlyList<StaffUserDto>> GetAllAsync(
        string? role,
        Guid? branchId,
        bool includeInactive,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Users
            .AsNoTracking()
            .Where(u => u.StudentId == null && u.Role != UserRoles.Student)
            .Include(u => u.Branch)
            .Include(u => u.InstructorAssignments)
                .ThenInclude(a => a.Branch)
            .AsQueryable();

        if (!includeInactive)
        {
            query = query.Where(u => u.IsActive);
        }

        if (!string.IsNullOrWhiteSpace(role))
        {
            var normalizedRole = role.Trim();
            query = query.Where(u => u.Role == normalizedRole);
        }

        if (branchId.HasValue)
        {
            var targetBranchId = branchId.Value;
            query = query.Where(u =>
                u.BranchId == targetBranchId ||
                u.InstructorAssignments.Any(a => a.BranchId == targetBranchId));
        }

        var users = await query
            .OrderBy(u => u.FullName)
            .ToListAsync(cancellationToken);

        return users.Select(u => MapToDto(u)).ToList();
    }

    public async Task<(StaffUserDto? User, bool Conflict, string? Error)> CreateAsync(
        CreateStaffUserDto dto,
        CancellationToken cancellationToken = default)
    {
        var role = dto.Role.Trim();
        if (!IsAllowedRole(role))
        {
            return (null, false, "Role must be ChiefInstructor, BranchInstructor, or Judge.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var emailExists = await dbContext.Users
            .AnyAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        if (emailExists)
        {
            return (null, true, $"An account with email '{normalizedEmail}' already exists.");
        }

        var (branches, branchError) = await ResolveBranchesForRoleAsync(
            role,
            dto.BranchId,
            dto.BranchIds,
            cancellationToken);

        if (branchError is not null)
        {
            return (null, false, branchError);
        }

        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = dto.FullName.Trim(),
            Email = normalizedEmail,
            PhoneNumber = string.IsNullOrWhiteSpace(dto.PhoneNumber) ? null : dto.PhoneNumber.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role = role,
            BranchId = branches.FirstOrDefault()?.Id,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        foreach (var branch in branches)
        {
            user.InstructorAssignments.Add(new InstructorAssignment
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                BranchId = branch.Id
            });
        }

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(user, branches), false, null);
    }

    public async Task<(StaffUserDto? User, bool NotFound, bool Conflict, string? Error)> UpdateAsync(
        Guid id,
        UpdateStaffUserDto dto,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.Users
            .Include(u => u.InstructorAssignments)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

        if (user is null)
        {
            return (null, true, false, null);
        }

        var role = dto.Role.Trim();
        if (user.StudentId.HasValue && !string.Equals(user.Role, role, StringComparison.Ordinal))
        {
            return (null, false, false, "Cannot change the role of a linked student portal account.");
        }

        if (!IsAllowedRole(role))
        {
            return (null, false, false, "Role must be ChiefInstructor, BranchInstructor, or Judge.");
        }

        if (user.Role == UserRoles.ChiefInstructor &&
            !string.Equals(role, UserRoles.ChiefInstructor, StringComparison.Ordinal))
        {
            var hasOtherActiveAdmin = await dbContext.Users
                .AsNoTracking()
                .AnyAsync(
                    u => u.Id != user.Id && u.IsActive && u.Role == UserRoles.ChiefInstructor,
                    cancellationToken);

            if (!hasOtherActiveAdmin)
            {
                return (null, false, false, "Cannot demote the last active Chief Instructor.");
            }
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var duplicateEmail = await dbContext.Users
            .AnyAsync(u => u.Id != id && u.Email.ToLower() == normalizedEmail, cancellationToken);

        if (duplicateEmail)
        {
            return (null, false, true, $"An account with email '{normalizedEmail}' already exists.");
        }

        var (branches, branchError) = await ResolveBranchesForRoleAsync(
            role,
            dto.BranchId,
            dto.BranchIds,
            cancellationToken);

        if (branchError is not null)
        {
            return (null, false, false, branchError);
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var roleChanged = !string.Equals(user.Role, role, StringComparison.Ordinal);

        user.FullName = dto.FullName.Trim();
        user.Email = normalizedEmail;
        user.PhoneNumber = string.IsNullOrWhiteSpace(dto.PhoneNumber) ? null : dto.PhoneNumber.Trim();
        user.Role = role;
        user.BranchId = branches.FirstOrDefault()?.Id;
        if (roleChanged)
        {
            user.TokenVersion++;
        }

        if (user.InstructorAssignments.Count > 0)
        {
            dbContext.InstructorAssignments.RemoveRange(user.InstructorAssignments);
            user.InstructorAssignments.Clear();
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        foreach (var branch in branches)
        {
            dbContext.InstructorAssignments.Add(new InstructorAssignment
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                BranchId = branch.Id
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (MapToDto(user, branches), false, false, null);
    }

    public async Task<(StaffUserDto? User, bool NotFound, string? Error)> UpdateStatusAsync(
        Guid currentUserId,
        Guid targetUserId,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        if (currentUserId == targetUserId && !isActive)
        {
            return (null, false, "You cannot deactivate your own account.");
        }

        var user = await dbContext.Users
            .Include(u => u.Branch)
            .Include(u => u.InstructorAssignments)
                .ThenInclude(a => a.Branch)
            .FirstOrDefaultAsync(
                u => u.Id == targetUserId && u.StudentId == null && u.Role != UserRoles.Student,
                cancellationToken);

        if (user is null)
        {
            return (null, true, null);
        }

        user.IsActive = isActive;
        if (!isActive)
        {
            // Bump TokenVersion so unexpired JWTs remain invalid if the account is reactivated later.
            user.TokenVersion++;
        }
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(user), false, null);
    }

    public async Task<(bool NotFound, string? Error)> ResetPasswordAsync(
        Guid id,
        string newPassword,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.Users
            .FirstOrDefaultAsync(
                u => u.Id == id && u.StudentId == null && u.Role != UserRoles.Student,
                cancellationToken);

        if (user is null)
        {
            return (true, null);
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(newPassword);
        user.TokenVersion++;
        await dbContext.SaveChangesAsync(cancellationToken);

        return (false, null);
    }

    private async Task<(List<Branch> Branches, string? Error)> ResolveBranchesForRoleAsync(
        string role,
        Guid? singleBranchId,
        List<Guid>? branchIds,
        CancellationToken cancellationToken)
    {
        if (role != UserRoles.BranchInstructor)
        {
            return ([], null);
        }

        var requestedIds = (branchIds ?? [])
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToList();

        if (requestedIds.Count == 0 && singleBranchId.HasValue && singleBranchId.Value != Guid.Empty)
        {
            requestedIds.Add(singleBranchId.Value);
        }

        if (requestedIds.Count == 0)
        {
            return ([], "At least one branch must be assigned to a BranchInstructor.");
        }

        var branches = await dbContext.Branches
            .AsNoTracking()
            .Where(b => requestedIds.Contains(b.Id) && b.IsActive)
            .OrderBy(b => b.Name)
            .ToListAsync(cancellationToken);

        if (branches.Count != requestedIds.Count)
        {
            return ([], "One or more selected branches do not exist or are inactive.");
        }

        return (branches, null);
    }

    private static StaffUserDto MapToDto(User user, List<Branch>? resolvedBranches = null)
    {
        var branches = resolvedBranches
            ?? user.InstructorAssignments
                .Where(a => a.Branch is not null)
                .Select(a => a.Branch)
                .OrderBy(b => b.Name)
                .ToList();

        if (branches.Count == 0 && user.Branch is not null)
        {
            branches = [user.Branch];
        }

        return new StaffUserDto
        {
            Id = user.Id,
            FullName = user.FullName,
            Email = user.Email,
            PhoneNumber = user.PhoneNumber,
            Role = user.Role,
            BranchId = branches.FirstOrDefault()?.Id ?? user.BranchId,
            BranchName = branches.Count > 0 ? string.Join(", ", branches.Select(b => b.Name)) : null,
            BranchIds = branches.Select(b => b.Id).ToList(),
            BranchNames = branches.Select(b => b.Name).ToList(),
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt
        };
    }
}
