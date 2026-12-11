using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notifications;

namespace SenseiDesk.API.Services;

/// <summary>
/// Records and queries outbound WhatsApp notification audit logs with strict branch isolation.
/// </summary>
public class NotificationService(AppDbContext dbContext) : INotificationService
{
    public async Task<(NotificationLogDto? Log, bool NotFound, bool Forbidden, string? Error)> LogAsync(
        CallerScope caller,
        CreateNotificationLogDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!NotificationCategories.IsValid(dto.Category))
        {
            return (null, false, false, "Category must be AbsenteeAlert, FeeReminder, FeeReceipt, BeltExam, or Custom.");
        }

        var student = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .FirstOrDefaultAsync(s => s.Id == dto.StudentId, cancellationToken);

        if (student is null)
        {
            return (null, true, false, null);
        }

        if (!caller.HasBranchAccess(student.BranchId))
        {
            return (null, false, true, null);
        }

        var sentByName = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == caller.UserId)
            .Select(u => u.FullName)
            .FirstOrDefaultAsync(cancellationToken) ?? "Instructor";

        var channel = string.IsNullOrWhiteSpace(dto.Channel) ? "WhatsApp" : dto.Channel.Trim();
        var preview = dto.MessagePreview.Trim();
        if (preview.Length > 1000)
        {
            preview = preview[..1000];
        }

        var log = new NotificationLog
        {
            Id = Guid.NewGuid(),
            StudentId = student.Id,
            BranchId = student.BranchId,
            Channel = channel,
            Category = dto.Category,
            RecipientPhone = dto.RecipientPhone.Trim(),
            MessagePreview = preview,
            Status = NotificationStatuses.Sent,
            SentByUserId = caller.UserId,
            SentAt = DateTime.UtcNow
        };

        dbContext.NotificationLogs.Add(log);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (new NotificationLogDto(
            log.Id,
            log.StudentId,
            student.FullName,
            student.DojoIdCode,
            log.BranchId,
            student.Branch.Name,
            log.Channel,
            log.Category,
            log.RecipientPhone,
            log.MessagePreview,
            log.Status,
            log.SentByUserId,
            sentByName,
            log.SentAt), false, false, null);
    }

    public async Task<(IReadOnlyList<NotificationLogDto>? Logs, bool Forbidden)> GetLogsAsync(
        CallerScope caller,
        Guid? branchId,
        Guid? studentId,
        string? category,
        string? channel,
        int limit = 50,
        CancellationToken cancellationToken = default)
    {
        if (branchId.HasValue && !caller.HasBranchAccess(branchId.Value))
        {
            return (null, true);
        }

        var clampedLimit = Math.Clamp(limit, 1, 200);

        var query = dbContext.NotificationLogs
            .AsNoTracking()
            .Include(l => l.Student)
            .Include(l => l.Branch)
            .Include(l => l.SentByUser)
            .AsQueryable();

        if (branchId.HasValue)
        {
            query = query.Where(l => l.BranchId == branchId.Value);
        }
        else if (!caller.IsAdmin)
        {
            var allowedBranches = caller.AssignedBranchIds;
            query = query.Where(l => allowedBranches.Contains(l.BranchId));
        }

        if (studentId.HasValue)
        {
            query = query.Where(l => l.StudentId == studentId.Value);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(l => l.Category == category.Trim());
        }

        if (!string.IsNullOrWhiteSpace(channel))
        {
            query = query.Where(l => l.Channel == channel.Trim());
        }

        var logs = await query
            .OrderByDescending(l => l.SentAt)
            .Take(clampedLimit)
            .Select(l => new NotificationLogDto(
                l.Id,
                l.StudentId,
                l.Student.FullName,
                l.Student.DojoIdCode,
                l.BranchId,
                l.Branch.Name,
                l.Channel,
                l.Category,
                l.RecipientPhone,
                l.MessagePreview,
                l.Status,
                l.SentByUserId,
                l.SentByUser != null ? l.SentByUser.FullName : "System Auto",
                l.SentAt))
            .ToListAsync(cancellationToken);

        return (logs, false);
    }
}
