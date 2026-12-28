using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Suggestions;

namespace SenseiDesk.API.Services;

public class SuggestionService(
    AppDbContext dbContext,
    IWebPushService webPushService,
    ILogger<SuggestionService> logger) : ISuggestionService
{
    public async Task<(SuggestionDto? Suggestion, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateSuggestionDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!caller.StudentId.HasValue)
        {
            return (null, true, null);
        }

        var category = dto.Category?.Trim() ?? string.Empty;
        if (!SuggestionCategories.IsValid(category))
        {
            return (null, false, $"Invalid category. Allowed values: {string.Join(", ", SuggestionCategories.All)}.");
        }

        var subject = dto.Subject?.Trim() ?? string.Empty;
        if (subject.Length == 0 || subject.Length > 120)
        {
            return (null, false, "Subject is required and must be 120 characters or fewer.");
        }

        var message = dto.Message?.Trim() ?? string.Empty;
        if (message.Length == 0 || message.Length > 1500)
        {
            return (null, false, "Message is required and must be 1500 characters or fewer.");
        }

        var student = await dbContext.Students
            .AsNoTracking()
            .Where(s => s.Id == caller.StudentId.Value && s.IsActive)
            .Select(s => new
            {
                s.Id,
                s.FullName,
                s.DojoIdCode,
                s.BranchId,
                BranchName = s.Branch.Name
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (student is null)
        {
            return (null, true, null);
        }

        var entity = new StudentSuggestion
        {
            Id = Guid.NewGuid(),
            StudentId = student.Id,
            BranchId = student.BranchId,
            Category = category,
            Subject = subject,
            Message = message,
            Status = SuggestionStatuses.Open,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.StudentSuggestions.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (
            new SuggestionDto(
                entity.Id,
                entity.StudentId,
                student.FullName,
                student.DojoIdCode,
                entity.BranchId,
                student.BranchName,
                entity.Category,
                entity.Subject,
                entity.Message,
                entity.Status,
                entity.InstructorReply,
                entity.RepliedByUserId,
                null,
                entity.RepliedAt,
                entity.CreatedAt),
            false,
            null);
    }

    public async Task<(IReadOnlyList<SuggestionDto> Suggestions, bool Forbidden)> GetMineAsync(
        CallerScope caller,
        CancellationToken cancellationToken = default)
    {
        if (!caller.StudentId.HasValue)
        {
            return ([], true);
        }

        var studentId = caller.StudentId.Value;

        var suggestions = await dbContext.StudentSuggestions
            .AsNoTracking()
            .Where(s => s.StudentId == studentId)
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new SuggestionDto(
                s.Id,
                s.StudentId,
                s.Student.FullName,
                s.Student.DojoIdCode,
                s.BranchId,
                s.Branch.Name,
                s.Category,
                s.Subject,
                s.Message,
                s.Status,
                s.InstructorReply,
                s.RepliedByUserId,
                s.RepliedByUser != null ? s.RepliedByUser.FullName : null,
                s.RepliedAt,
                s.CreatedAt))
            .ToListAsync(cancellationToken);

        return (suggestions, false);
    }

    public async Task<(IReadOnlyList<SuggestionDto> Suggestions, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        string? status,
        string? category,
        CancellationToken cancellationToken = default)
    {
        if (!caller.IsAdmin && branchId.HasValue && !caller.AssignedBranchIds.Contains(branchId.Value))
        {
            return ([], true);
        }

        var query = dbContext.StudentSuggestions
            .AsNoTracking()
            .AsQueryable();

        if (!caller.IsAdmin)
        {
            query = query.Where(s => caller.AssignedBranchIds.Contains(s.BranchId));
        }

        if (branchId.HasValue)
        {
            query = query.Where(s => s.BranchId == branchId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmedStatus = status.Trim();
            query = query.Where(s => s.Status == trimmedStatus);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var trimmedCategory = category.Trim();
            query = query.Where(s => s.Category == trimmedCategory);
        }

        var suggestions = await query
            .OrderByDescending(s => s.Status == SuggestionStatuses.Open)
            .ThenByDescending(s => s.CreatedAt)
            .Select(s => new SuggestionDto(
                s.Id,
                s.StudentId,
                s.Student.FullName,
                s.Student.DojoIdCode,
                s.BranchId,
                s.Branch.Name,
                s.Category,
                s.Subject,
                s.Message,
                s.Status,
                s.InstructorReply,
                s.RepliedByUserId,
                s.RepliedByUser != null ? s.RepliedByUser.FullName : null,
                s.RepliedAt,
                s.CreatedAt))
            .ToListAsync(cancellationToken);

        return (suggestions, false);
    }

    public async Task<(SuggestionDto? Suggestion, bool NotFound, bool Forbidden, string? Error)> RespondAsync(
        CallerScope caller,
        Guid id,
        RespondSuggestionDto dto,
        CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.StudentSuggestions
            .Include(s => s.Student)
            .Include(s => s.Branch)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (entity is null)
        {
            return (null, true, false, null);
        }

        if (!caller.IsAdmin && !caller.AssignedBranchIds.Contains(entity.BranchId))
        {
            return (null, false, true, null);
        }

        var status = dto.Status?.Trim() ?? string.Empty;
        if (!SuggestionStatuses.IsValid(status))
        {
            return (null, false, false, $"Invalid status. Allowed values: {string.Join(", ", SuggestionStatuses.All)}.");
        }

        var trimmedReply = string.IsNullOrWhiteSpace(dto.InstructorReply)
            ? null
            : dto.InstructorReply.Trim();

        if (trimmedReply is not null && trimmedReply.Length > 1500)
        {
            return (null, false, false, "Instructor reply must be 1500 characters or fewer.");
        }

        var repliedByName = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == caller.UserId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(cancellationToken);

        entity.Status = status;
        entity.InstructorReply = trimmedReply;
        entity.RepliedByUserId = caller.UserId;
        entity.RepliedAt = DateTime.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        if (!string.IsNullOrEmpty(trimmedReply))
        {
            try
            {
                var linkedUserId = await dbContext.Users
                    .AsNoTracking()
                    .Where(u => u.StudentId == entity.StudentId && u.IsActive && u.Student != null && u.Student.IsActive)
                    .Select(u => (Guid?)u.Id)
                    .FirstOrDefaultAsync(cancellationToken);

                if (linkedUserId.HasValue)
                {
                    var preview = trimmedReply.Length > 120 ? $"{trimmedReply[..120]}..." : trimmedReply;
                    await webPushService.SendToUserAsync(
                        linkedUserId.Value,
                        $"Reply to: {entity.Subject}",
                        preview,
                        "/portal",
                        cancellationToken);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(
                    ex,
                    "Failed to send Web Push notification for suggestion reply {SuggestionId}",
                    entity.Id);
            }
        }

        return (
            new SuggestionDto(
                entity.Id,
                entity.StudentId,
                entity.Student.FullName,
                entity.Student.DojoIdCode,
                entity.BranchId,
                entity.Branch.Name,
                entity.Category,
                entity.Subject,
                entity.Message,
                entity.Status,
                entity.InstructorReply,
                entity.RepliedByUserId,
                repliedByName,
                entity.RepliedAt,
                entity.CreatedAt),
            false,
            false,
            null);
    }
}
