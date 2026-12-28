using System.Net;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notifications;

namespace SenseiDesk.API.Services;

/// <summary>
/// Scans overdue/due-soon fees and consecutive absentee streaks and dispatches automated Email + Web Push reminders.
/// </summary>
public class ReminderDispatcher(
    AppDbContext dbContext,
    IEmailService emailService,
    IWebPushService webPushService,
    ILogger<ReminderDispatcher> logger) : IReminderDispatcher
{
    private const int CooldownDays = 7;
    private const int AbsenteeThreshold = 3;
    private static readonly SemaphoreSlim RunLock = new(1, 1);

    public async Task<ReminderRunSummaryDto?> RunDailyRemindersAsync(CancellationToken cancellationToken = default)
    {
        if (!await RunLock.WaitAsync(0, cancellationToken))
        {
            return null;
        }

        try
        {
            return await ExecuteRunAsync(cancellationToken);
        }
        finally
        {
            RunLock.Release();
        }
    }

    private async Task<ReminderRunSummaryDto> ExecuteRunAsync(CancellationToken cancellationToken)
    {
        var utcNow = DateTime.UtcNow;
        var today = DateOnly.FromDateTime(utcNow.AddHours(5.5)); // IST calendar date
        var dueCutoff = today.AddDays(2);
        var cooldownStart = utcNow.AddDays(-CooldownDays);

        var emailsSent = 0;
        var pushSent = 0;
        var skipped = 0;

        // Track (StudentId, Channel) pairs that already received a SENT automated reminder in the last 7 days
        var recentSentFeeLogs = await dbContext.NotificationLogs
            .AsNoTracking()
            .Where(n =>
                n.SentByUserId == null &&
                n.Status == NotificationStatuses.Sent &&
                n.Category == NotificationCategories.FeeReminder &&
                n.SentAt >= cooldownStart)
            .Select(n => new { n.StudentId, n.Channel })
            .Distinct()
            .ToListAsync(cancellationToken);

        var recentFeeCooldown = recentSentFeeLogs
            .Select(x => (x.StudentId, x.Channel))
            .ToHashSet();

        var recentSentAbsenteeLogs = await dbContext.NotificationLogs
            .AsNoTracking()
            .Where(n =>
                n.SentByUserId == null &&
                n.Status == NotificationStatuses.Sent &&
                n.Category == NotificationCategories.AbsenteeAlert &&
                n.SentAt >= cooldownStart)
            .Select(n => new { n.StudentId, n.Channel })
            .Distinct()
            .ToListAsync(cancellationToken);

        var recentAbsenteeCooldown = recentSentAbsenteeLogs
            .Select(x => (x.StudentId, x.Channel))
            .ToHashSet();

        // 1. Scan overdue or due-soon (within 2 days) unpaid fees
        var unpaidFees = await dbContext.FeeRecords
            .AsNoTracking()
            .Include(f => f.Student)
            .Include(f => f.Branch)
            .Where(f => f.Status != FeeStatuses.Paid && f.DueDate <= dueCutoff && f.Student.IsActive)
            .OrderBy(f => f.DueDate)
            .ToListAsync(cancellationToken);

        var feeGroups = unpaidFees
            .GroupBy(f => f.StudentId)
            .ToList();

        // Preload active portal users for relevant students
        var portalUsersByStudent = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.StudentId != null)
            .ToDictionaryAsync(u => u.StudentId!.Value, cancellationToken);

        var subscribedUserIds = await dbContext.PushSubscriptions
            .AsNoTracking()
            .Select(p => p.UserId)
            .Distinct()
            .ToHashSetAsync(cancellationToken);

        foreach (var group in feeGroups)
        {
            var first = group.First();
            var student = first.Student;
            var branchName = first.Branch.Name;
            var totalDue = group.Sum(f => f.Amount);
            var earliestDue = group.Min(f => f.DueDate);
            var count = group.Count();

            var label = FormatFeeLabels(group);

            portalUsersByStudent.TryGetValue(student.Id, out var portalUser);
            var hasEmail = portalUser is not null && !string.IsNullOrWhiteSpace(portalUser.Email);
            var hasPush = portalUser is not null && subscribedUserIds.Contains(portalUser.Id);
            var sendEmail = hasEmail && !recentFeeCooldown.Contains((student.Id, NotificationChannels.Email));
            var sendPush = hasPush && !recentFeeCooldown.Contains((student.Id, NotificationChannels.WebPush));

            if (!hasEmail && !hasPush)
            {
                skipped++;
                continue;
            }

            if (!sendEmail && !sendPush)
            {
                continue;
            }

            var preview = $"Fee Reminder: Rs.{totalDue:0.##} due ({label}, due {earliestDue:yyyy-MM-dd}) for {student.FullName} at {branchName}.".Truncate(1000);
            var wroteAnyLog = false;

            if (sendEmail && portalUser is not null)
            {
                var subject = $"Fee Reminder – {student.FullName} ({branchName})";
                var html = BuildFeeReminderHtml(student.FullName, branchName, totalDue, label, earliestDue);
                var (ok, err) = await emailService.SendHtmlEmailAsync(
                    portalUser.Email,
                    student.FullName,
                    subject,
                    html,
                    cancellationToken);

                if (ok)
                {
                    emailsSent++;
                    recentFeeCooldown.Add((student.Id, NotificationChannels.Email));
                }

                dbContext.NotificationLogs.Add(new NotificationLog
                {
                    Id = Guid.NewGuid(),
                    StudentId = student.Id,
                    BranchId = student.BranchId,
                    Channel = NotificationChannels.Email,
                    Category = NotificationCategories.FeeReminder,
                    RecipientPhone = portalUser.Email,
                    MessagePreview = ok ? preview : $"{preview} [Error: {err}]".Truncate(1000),
                    Status = ok ? NotificationStatuses.Sent : NotificationStatuses.Failed,
                    SentByUserId = null,
                    SentAt = DateTime.UtcNow
                });
                wroteAnyLog = true;
            }

            if (sendPush && portalUser is not null)
            {
                var sent = await webPushService.SendToUserAsync(
                    portalUser.Id,
                    $"Fee Reminder – {branchName}",
                    $"Rs.{totalDue:0.##} ({label}) due by {earliestDue:dd MMM yyyy} for {student.FullName}.",
                    "/portal",
                    cancellationToken);

                if (sent > 0)
                {
                    pushSent++;
                    recentFeeCooldown.Add((student.Id, NotificationChannels.WebPush));
                }

                dbContext.NotificationLogs.Add(new NotificationLog
                {
                    Id = Guid.NewGuid(),
                    StudentId = student.Id,
                    BranchId = student.BranchId,
                    Channel = NotificationChannels.WebPush,
                    Category = NotificationCategories.FeeReminder,
                    RecipientPhone = "WebPush",
                    MessagePreview = preview,
                    Status = sent > 0 ? NotificationStatuses.Sent : NotificationStatuses.Failed,
                    SentByUserId = null,
                    SentAt = DateTime.UtcNow
                });
                wroteAnyLog = true;
            }

            if (wroteAnyLog)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        // 2. Scan active students with 3+ consecutive Absent records
        var activeStudents = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Where(s => s.IsActive)
            .ToListAsync(cancellationToken);

        var recentAttendance = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(a => a.Student.IsActive)
            .OrderByDescending(a => a.AttendanceDate)
            .ThenByDescending(a => a.MarkedAt)
            .Select(a => new { a.StudentId, a.Status })
            .ToListAsync(cancellationToken);

        var attendanceByStudent = recentAttendance
            .GroupBy(a => a.StudentId)
            .ToDictionary(g => g.Key, g => g.ToList());

        foreach (var student in activeStudents)
        {
            if (!attendanceByStudent.TryGetValue(student.Id, out var records) || records.Count < AbsenteeThreshold)
            {
                continue;
            }

            var consecutiveAbsences = 0;
            foreach (var rec in records)
            {
                if (rec.Status == AttendanceStatuses.Absent)
                {
                    consecutiveAbsences++;
                }
                else
                {
                    break;
                }
            }

            if (consecutiveAbsences < AbsenteeThreshold)
            {
                continue;
            }

            portalUsersByStudent.TryGetValue(student.Id, out var portalUser);
            var hasEmail = portalUser is not null && !string.IsNullOrWhiteSpace(portalUser.Email);
            var hasPush = portalUser is not null && subscribedUserIds.Contains(portalUser.Id);
            var sendEmail = hasEmail && !recentAbsenteeCooldown.Contains((student.Id, NotificationChannels.Email));
            var sendPush = hasPush && !recentAbsenteeCooldown.Contains((student.Id, NotificationChannels.WebPush));

            if (!hasEmail && !hasPush)
            {
                skipped++;
                continue;
            }

            if (!sendEmail && !sendPush)
            {
                continue;
            }

            var branchName = student.Branch.Name;
            var preview = $"Absentee Alert: {student.FullName} has missed {consecutiveAbsences} consecutive classes at {branchName}.".Truncate(1000);
            var wroteAnyLog = false;

            if (sendEmail && portalUser is not null)
            {
                var subject = $"Attendance Check-In – {student.FullName} ({branchName})";
                var html = BuildAbsenteeHtml(student.FullName, branchName, consecutiveAbsences);
                var (ok, err) = await emailService.SendHtmlEmailAsync(
                    portalUser.Email,
                    student.FullName,
                    subject,
                    html,
                    cancellationToken);

                if (ok)
                {
                    emailsSent++;
                    recentAbsenteeCooldown.Add((student.Id, NotificationChannels.Email));
                }

                dbContext.NotificationLogs.Add(new NotificationLog
                {
                    Id = Guid.NewGuid(),
                    StudentId = student.Id,
                    BranchId = student.BranchId,
                    Channel = NotificationChannels.Email,
                    Category = NotificationCategories.AbsenteeAlert,
                    RecipientPhone = portalUser.Email,
                    MessagePreview = ok ? preview : $"{preview} [Error: {err}]".Truncate(1000),
                    Status = ok ? NotificationStatuses.Sent : NotificationStatuses.Failed,
                    SentByUserId = null,
                    SentAt = DateTime.UtcNow
                });
                wroteAnyLog = true;
            }

            if (sendPush && portalUser is not null)
            {
                var sent = await webPushService.SendToUserAsync(
                    portalUser.Id,
                    $"Attendance Check-In – {branchName}",
                    $"{student.FullName} has missed {consecutiveAbsences} consecutive classes.",
                    "/portal",
                    cancellationToken);

                if (sent > 0)
                {
                    pushSent++;
                    recentAbsenteeCooldown.Add((student.Id, NotificationChannels.WebPush));
                }

                dbContext.NotificationLogs.Add(new NotificationLog
                {
                    Id = Guid.NewGuid(),
                    StudentId = student.Id,
                    BranchId = student.BranchId,
                    Channel = NotificationChannels.WebPush,
                    Category = NotificationCategories.AbsenteeAlert,
                    RecipientPhone = "WebPush",
                    MessagePreview = preview,
                    Status = sent > 0 ? NotificationStatuses.Sent : NotificationStatuses.Failed,
                    SentByUserId = null,
                    SentAt = DateTime.UtcNow
                });
                wroteAnyLog = true;
            }

            if (wroteAnyLog)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        logger.LogInformation(
            "Daily reminder run complete: EmailsSent={EmailsSent}, PushSent={PushSent}, Skipped={Skipped}",
            emailsSent,
            pushSent,
            skipped);

        return new ReminderRunSummaryDto(emailsSent, pushSent, skipped);
    }

    private static string FormatFeeLabels(IEnumerable<FeeRecord> fees)
    {
        var ordered = fees.OrderBy(f => f.DueDate).ThenBy(f => f.BillingMonth).ToList();
        var allMonthlyWithMonth = ordered.All(f =>
            f.FeeType == FeeTypes.Monthly && !string.IsNullOrWhiteSpace(f.BillingMonth));

        if (allMonthlyWithMonth)
        {
            var months = ordered
                .Select(f => FormatBillingMonth(f.BillingMonth!))
                .Distinct();
            return $"Monthly ({string.Join(", ", months)})";
        }

        var labels = ordered.Select(f =>
            string.IsNullOrWhiteSpace(f.BillingMonth)
                ? f.FeeType
                : $"{f.FeeType} ({FormatBillingMonth(f.BillingMonth)})");
        return string.Join(", ", labels);
    }

    private static string FormatBillingMonth(string billingMonth)
    {
        if (DateOnly.TryParseExact($"{billingMonth}-01", "yyyy-MM-dd", out var parsed))
        {
            return parsed.ToString("MMM yyyy");
        }

        return billingMonth;
    }

    private static string BuildFeeReminderHtml(
        string studentName,
        string branchName,
        decimal amount,
        string label,
        DateOnly dueDate)
    {
        var safeName = WebUtility.HtmlEncode(studentName);
        var safeBranch = WebUtility.HtmlEncode(branchName);
        var safeLabel = WebUtility.HtmlEncode(label);

        return $"""
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #09090B; color: #FAFAFA; border: 1px solid #1F1F24; border-radius: 8px; padding: 24px;">
              <p style="color: #D4A853; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px;">SenseiDesk – Karate School &amp; Tournament System</p>
              <h2 style="margin: 0 0 16px; color: #FAFAFA;">Dojo Fee Reminder</h2>
              <p style="color: #9CA3AF; line-height: 1.5;">Namaste <strong style="color: #FAFAFA;">{safeName}</strong>,</p>
              <p style="color: #9CA3AF; line-height: 1.5;">This is a gentle reminder from <strong style="color: #FAFAFA;">{safeBranch}</strong> regarding your pending dojo fee:</p>
              <div style="background: #111114; border: 1px solid #1F1F24; border-radius: 6px; padding: 14px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Fee:</strong> {safeLabel}</p>
                <p style="margin: 4px 0;"><strong>Amount Due:</strong> ₹{amount:0.00}</p>
                <p style="margin: 4px 0;"><strong>Due Date:</strong> {dueDate:dd MMM yyyy}</p>
              </div>
              <p style="color: #9CA3AF; font-size: 13px;">Please check your Student Portal for full fee details and receipts. Oss!</p>
            </div>
            """;
    }

    private static string BuildAbsenteeHtml(string studentName, string branchName, int missedCount)
    {
        var safeName = WebUtility.HtmlEncode(studentName);
        var safeBranch = WebUtility.HtmlEncode(branchName);

        return $"""
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #09090B; color: #FAFAFA; border: 1px solid #1F1F24; border-radius: 8px; padding: 24px;">
              <p style="color: #D4A853; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px;">SenseiDesk – Karate School &amp; Tournament System</p>
              <h2 style="margin: 0 0 16px; color: #FAFAFA;">We Missed You in Class</h2>
              <p style="color: #9CA3AF; line-height: 1.5;">Namaste <strong style="color: #FAFAFA;">{safeName}</strong>,</p>
              <p style="color: #9CA3AF; line-height: 1.5;">Our records at <strong style="color: #FAFAFA;">{safeBranch}</strong> show <strong style="color: #D4A853;">{missedCount} consecutive absences</strong>. We hope everything is well and look forward to seeing you back on the dojo floor soon. Oss!</p>
            </div>
            """;
    }
}

internal static class StringTruncationExtensions
{
    public static string Truncate(this string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];
}
