using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Portal;

namespace SenseiDesk.API.Services;

/// <summary>
/// Provides self-service read-only dashboard data strictly scoped to the authenticated student's JWT studentId.
/// </summary>
public class PortalService(AppDbContext dbContext) : IPortalService
{
    public async Task<(PortalDashboardDto? Dashboard, bool Forbidden, bool NotFound)> GetDashboardAsync(
        CallerScope caller,
        CancellationToken cancellationToken = default)
    {
        if (!caller.StudentId.HasValue)
        {
            return (null, true, false);
        }

        var studentId = caller.StudentId.Value;

        var student = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Include(s => s.CurrentBeltRank)
            .FirstOrDefaultAsync(s => s.Id == studentId && s.IsActive, cancellationToken);

        if (student is null)
        {
            return (null, false, true);
        }

        var nextBelt = await dbContext.BeltRanks
            .AsNoTracking()
            .OrderBy(b => b.OrderIndex)
            .FirstOrDefaultAsync(b => b.OrderIndex == student.CurrentBeltRank.OrderIndex + 1, cancellationToken);

        var attendanceRecords = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(a => a.StudentId == studentId)
            .OrderByDescending(a => a.AttendanceDate)
            .ToListAsync(cancellationToken);

        var hasPromoted = student.LastBeltPromotionDate.HasValue;
        var baselineDate = student.LastBeltPromotionDate ?? student.JoinedDate;

        var eligibleDates = attendanceRecords
            .Where(a => a.Status is AttendanceStatuses.Present or AttendanceStatuses.Late)
            .Select(a => a.AttendanceDate)
            .ToList();

        var classesAttended = hasPromoted
            ? eligibleDates.Count(d => d > baselineDate)
            : eligibleDates.Count;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var monthsCompleted = ComputeCompletedMonths(baselineDate, today);

        var minClasses = nextBelt?.MinClassesRequired ?? 0;
        var minMonths = nextBelt?.MinMonthsRequired ?? 0;
        var isEligible = nextBelt is not null &&
                         classesAttended >= minClasses &&
                         monthsCompleted >= minMonths;

        var presentCount = attendanceRecords.Count(a => a.Status == AttendanceStatuses.Present);
        var lateCount = attendanceRecords.Count(a => a.Status == AttendanceStatuses.Late);
        var absentCount = attendanceRecords.Count(a => a.Status == AttendanceStatuses.Absent);
        var consecutiveAbsences = 0;
        foreach (var rec in attendanceRecords)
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
        var totalClasses = attendanceRecords.Count;
        var rate = totalClasses == 0
            ? 0
            : Math.Round((double)(presentCount + lateCount) / totalClasses * 100, 1);

        var recentAttendance = attendanceRecords
            .Take(15)
            .Select(a => new PortalAttendanceRecordDto(
                a.Id,
                a.AttendanceDate,
                a.Status,
                a.MarkedAt))
            .ToList();

        var rawFees = await dbContext.FeeRecords
            .AsNoTracking()
            .Where(f => f.StudentId == studentId)
            .OrderByDescending(f => f.DueDate)
            .ThenByDescending(f => f.CreatedAt)
            .ToListAsync(cancellationToken);

        var fees = rawFees
            .Select(f =>
            {
                var effectiveStatus = f.Status == FeeStatuses.Pending && f.DueDate < today
                    ? FeeStatuses.Overdue
                    : f.Status;
                return new PortalFeeItemDto(
                    f.Id,
                    f.FeeType,
                    f.BillingMonth,
                    f.Amount,
                    f.DueDate,
                    effectiveStatus,
                    f.PaymentMethod,
                    f.PaidAt,
                    f.ReceiptNumber,
                    f.Remarks);
            })
            .ToList();

        var promotions = await dbContext.BeltGradingResults
            .AsNoTracking()
            .Include(r => r.BeltExam)
            .Include(r => r.TargetBeltRank)
            .Where(r => r.StudentId == studentId && r.Passed)
            .OrderByDescending(r => r.BeltExam.ExamDate)
            .Select(r => new PortalPromotionItemDto(
                r.Id,
                r.BeltExam.Title,
                r.BeltExam.ExamDate,
                r.TargetBeltRank.Name,
                r.TargetBeltRank.ColorHex,
                r.KihonScore + r.KataScore + r.KumiteScore + r.FitnessScore,
                r.CertificateNumber))
            .ToListAsync(cancellationToken);

        var dashboard = new PortalDashboardDto(
            new PortalStudentProfileDto(
                student.Id,
                student.DojoIdCode,
                student.FullName,
                student.BranchId,
                student.Branch.Name,
                student.CurrentBeltRankId,
                student.CurrentBeltRank.Name,
                student.CurrentBeltRank.ColorHex,
                student.JoinedDate,
                student.LastBeltPromotionDate,
                student.ParentPhone,
                student.EmergencyContact),
            new PortalEligibilityDto(
                nextBelt?.Id,
                nextBelt?.Name,
                nextBelt?.ColorHex,
                classesAttended,
                minClasses,
                monthsCompleted,
                minMonths,
                isEligible,
                nextBelt?.SyllabusMarkdown ?? student.CurrentBeltRank.SyllabusMarkdown),
            new PortalAttendanceSummaryDto(
                totalClasses,
                presentCount,
                lateCount,
                absentCount,
                consecutiveAbsences,
                rate,
                recentAttendance),
            fees,
            promotions);

        return (dashboard, false, false);
    }

    private static int ComputeCompletedMonths(DateOnly start, DateOnly end)
    {
        if (end <= start) return 0;
        var months = (end.Year - start.Year) * 12 + (end.Month - start.Month);
        if (end.Day < start.Day) months--;
        return Math.Max(0, months);
    }
}
