using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notices;

namespace SenseiDesk.API.Services;

/// <summary>
/// Manages academy-wide and branch-scoped notices ordered by pinned status and recency.
/// </summary>
public class NoticeService(AppDbContext dbContext) : INoticeService
{
    public async Task<IReadOnlyList<NoticeDto>> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Notices
            .AsNoTracking()
            .Include(n => n.Branch)
            .Include(n => n.CreatedByUser)
            .AsQueryable();

        if (caller.IsAdmin)
        {
            if (branchId.HasValue)
            {
                query = query.Where(n => n.BranchId == null || n.BranchId == branchId.Value);
            }
        }
        else
        {
            var allowedBranches = caller.AssignedBranchIds;
            query = query.Where(n =>
                n.BranchId == null ||
                (n.BranchId.HasValue && allowedBranches.Contains(n.BranchId.Value)));

            if (branchId.HasValue && allowedBranches.Contains(branchId.Value))
            {
                query = query.Where(n => n.BranchId == null || n.BranchId == branchId.Value);
            }
        }

        return await query
            .OrderByDescending(n => n.IsPinned)
            .ThenByDescending(n => n.CreatedAt)
            .Select(n => new NoticeDto(
                n.Id,
                n.Title,
                n.Content,
                n.Category,
                n.BranchId,
                n.Branch != null ? n.Branch.Name : null,
                n.IsPinned,
                n.CreatedByUserId,
                n.CreatedByUser.FullName,
                n.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<(NoticeDto? Notice, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateNoticeDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!NoticeCategories.IsValid(dto.Category))
        {
            return (null, false, "Category must be General, Exam, Tournament, or Holiday.");
        }

        if (!caller.IsAdmin)
        {
            if (!dto.BranchId.HasValue || !caller.HasBranchAccess(dto.BranchId.Value))
            {
                return (null, true, null);
            }
        }

        string? branchName = null;
        if (dto.BranchId.HasValue)
        {
            var branch = await dbContext.Branches
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.Id == dto.BranchId.Value, cancellationToken);

            if (branch is null)
            {
                return (null, false, "Target branch was not found.");
            }

            branchName = branch.Name;
        }

        var authorName = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == caller.UserId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(cancellationToken) ?? "Instructor";

        var notice = new Notice
        {
            Title = dto.Title.Trim(),
            Content = dto.Content.Trim(),
            Category = dto.Category,
            BranchId = dto.BranchId,
            IsPinned = dto.IsPinned,
            CreatedByUserId = caller.UserId,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.Notices.Add(notice);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (new NoticeDto(
            notice.Id,
            notice.Title,
            notice.Content,
            notice.Category,
            notice.BranchId,
            branchName,
            notice.IsPinned,
            notice.CreatedByUserId,
            authorName,
            notice.CreatedAt), false, null);
    }

    public async Task<(bool NotFound, bool Forbidden)> DeleteAsync(
        CallerScope caller,
        int id,
        CancellationToken cancellationToken = default)
    {
        var notice = await dbContext.Notices
            .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);

        if (notice is null)
        {
            return (true, false);
        }

        if (!caller.IsAdmin)
        {
            if (!notice.BranchId.HasValue || !caller.HasBranchAccess(notice.BranchId.Value))
            {
                return (false, true);
            }
        }

        dbContext.Notices.Remove(notice);
        await dbContext.SaveChangesAsync(cancellationToken);
        return (false, false);
    }
}
