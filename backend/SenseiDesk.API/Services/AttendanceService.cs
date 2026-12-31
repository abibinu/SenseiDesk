using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Attendance;

namespace SenseiDesk.API.Services;

public class AttendanceService(AppDbContext dbContext) : IAttendanceService
{
    public async Task<(IReadOnlyList<AttendanceSheetItemDto>? Items, bool Forbidden, string? Error)> GetDailySheetAsync(
        CallerScope caller,
        Guid? branchId,
        DateOnly date,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveRequiredBranch(caller, branchId, out var targetBranchId, out var forbidden, out var error))
        {
            return (null, forbidden, error);
        }

        var students = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.CurrentBeltRank)
            .Where(s => s.BranchId == targetBranchId && s.IsActive)
            .OrderBy(s => s.FullName)
            .ToListAsync(cancellationToken);

        var recordsByStudent = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(a => a.BranchId == targetBranchId && a.AttendanceDate == date)
            .ToDictionaryAsync(a => a.StudentId, cancellationToken);

        var items = students.Select(s =>
        {
            recordsByStudent.TryGetValue(s.Id, out var record);
            return new AttendanceSheetItemDto
            {
                StudentId = s.Id,
                DojoIdCode = s.DojoIdCode,
                FullName = s.FullName,
                CurrentBeltName = s.CurrentBeltRank.Name,
                CurrentBeltColorHex = s.CurrentBeltRank.ColorHex,
                Status = record?.Status,
                MarkedAt = record?.MarkedAt
            };
        }).ToList();

        return (items, false, null);
    }

    public async Task<(BulkAttendanceResultDto? Result, bool Forbidden, string? Error)> SaveBulkAsync(
        CallerScope caller,
        BulkAttendanceRequestDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveRequiredBranch(caller, dto.BranchId, out var targetBranchId, out var forbidden, out var error))
        {
            return (null, forbidden, error);
        }

        if (dto.AttendanceDate == default || dto.AttendanceDate > TodayIst())
        {
            return (null, false, "AttendanceDate must be a valid date on or before today (IST).");
        }

        if (dto.Entries is null || dto.Entries.Count == 0 || dto.Entries.Count > 500)
        {
            return (null, false, "Entries must contain between 1 and 500 items.");
        }

        if (dto.Entries.Any(e => e is null))
        {
            return (null, false, "Entries cannot contain null items.");
        }

        foreach (var entry in dto.Entries)
        {
            if (!AttendanceStatuses.IsValid(entry.Status))
            {
                return (null, false, $"Invalid attendance status '{entry.Status}'. Allowed values: Present, Absent, Late.");
            }
        }

        var duplicateIds = dto.Entries
            .GroupBy(e => e.StudentId)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();
        if (duplicateIds.Count > 0)
        {
            return (null, false, "Duplicate student entries are not allowed in the same attendance submission.");
        }

        var requestedIds = dto.Entries.Select(e => e.StudentId).ToList();
        var validStudentIds = await dbContext.Students
            .AsNoTracking()
            .Where(s => requestedIds.Contains(s.Id) && s.BranchId == targetBranchId && s.IsActive)
            .Select(s => s.Id)
            .ToListAsync(cancellationToken);

        if (validStudentIds.Count != requestedIds.Count)
        {
            // If a BranchInstructor attempts to mark a student from another branch, enforce 403 Forbidden.
            if (!caller.IsAdmin)
            {
                return (null, true, null);
            }

            return (null, false, "One or more students do not belong to the specified branch or are inactive.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var existingRecords = await dbContext.AttendanceRecords
            .Where(a => requestedIds.Contains(a.StudentId) && a.AttendanceDate == dto.AttendanceDate)
            .ToDictionaryAsync(a => a.StudentId, cancellationToken);

        var now = DateTime.UtcNow;
        var savedCount = 0;
        foreach (var entry in dto.Entries)
        {
            if (existingRecords.TryGetValue(entry.StudentId, out var existing))
            {
                // Preserve historical attendance recorded at another branch prior to a student transfer.
                if (!caller.IsAdmin && existing.BranchId != targetBranchId)
                {
                    continue;
                }

                existing.Status = entry.Status;
                existing.BranchId = targetBranchId;
                existing.MarkedByUserId = caller.UserId;
                existing.MarkedAt = now;
                savedCount++;
            }
            else
            {
                dbContext.AttendanceRecords.Add(new AttendanceRecord
                {
                    Id = Guid.NewGuid(),
                    StudentId = entry.StudentId,
                    BranchId = targetBranchId,
                    AttendanceDate = dto.AttendanceDate,
                    Status = entry.Status,
                    MarkedByUserId = caller.UserId,
                    MarkedAt = now
                });
                savedCount++;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (new BulkAttendanceResultDto
        {
            BranchId = targetBranchId,
            AttendanceDate = dto.AttendanceDate,
            RecordsSaved = savedCount
        }, false, null);
    }

    public async Task<(IReadOnlyList<AbsenteeAlertDto>? Alerts, bool Forbidden, string? Error)> GetAbsenteeAlertsAsync(
        CallerScope caller,
        Guid? branchId,
        int threshold,
        CancellationToken cancellationToken = default)
    {
        if (threshold < 1)
        {
            return (null, false, "Threshold must be at least 1.");
        }

        IReadOnlyList<Guid>? scopedBranchIds;
        if (caller.IsAdmin)
        {
            scopedBranchIds = branchId.HasValue ? [branchId.Value] : null;
        }
        else
        {
            if (caller.AssignedBranchIds.Count == 0)
            {
                return (null, true, null);
            }

            if (branchId.HasValue)
            {
                if (!caller.AssignedBranchIds.Contains(branchId.Value))
                {
                    return (null, true, null);
                }

                scopedBranchIds = [branchId.Value];
            }
            else
            {
                scopedBranchIds = caller.AssignedBranchIds;
            }
        }

        var studentsQuery = dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Where(s => s.IsActive);

        if (scopedBranchIds is not null)
        {
            studentsQuery = studentsQuery.Where(s => scopedBranchIds.Contains(s.BranchId));
        }

        var students = await studentsQuery.ToListAsync(cancellationToken);
        if (students.Count == 0)
        {
            return ([], false, null);
        }

        var studentIds = students.Select(s => s.Id).ToList();
        var cutoffDate = TodayIst().AddDays(-180);
        var rawRecords = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(a => studentIds.Contains(a.StudentId) && a.AttendanceDate >= cutoffDate)
            .OrderByDescending(a => a.AttendanceDate)
            .ThenByDescending(a => a.MarkedAt)
            .ToListAsync(cancellationToken);

        var recordsByStudent = rawRecords
            .GroupBy(a => a.StudentId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var alerts = new List<AbsenteeAlertDto>();

        foreach (var student in students)
        {
            if (!recordsByStudent.TryGetValue(student.Id, out var history) || history.Count == 0)
            {
                continue;
            }

            var consecutiveAbsences = 0;
            foreach (var record in history)
            {
                if (record.Status == AttendanceStatuses.Absent)
                {
                    consecutiveAbsences++;
                }
                else
                {
                    break;
                }
            }

            if (consecutiveAbsences >= threshold)
            {
                alerts.Add(new AbsenteeAlertDto
                {
                    StudentId = student.Id,
                    DojoIdCode = student.DojoIdCode,
                    FullName = student.FullName,
                    BranchId = student.BranchId,
                    BranchName = student.Branch.Name,
                    ParentPhone = student.ParentPhone,
                    EmergencyContact = student.EmergencyContact,
                    ConsecutiveAbsences = consecutiveAbsences,
                    LastAbsentDate = history[0].AttendanceDate
                });
            }
        }

        var ordered = alerts
            .OrderByDescending(a => a.ConsecutiveAbsences)
            .ThenBy(a => a.FullName)
            .ToList();

        return (ordered, false, null);
    }

    public async Task<(int DeletedCount, bool Forbidden, string? Error)> DeleteByBranchAndDateAsync(
        CallerScope caller,
        Guid? branchId,
        DateOnly date,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveRequiredBranch(caller, branchId, out var targetBranchId, out var forbidden, out var error))
        {
            return (0, forbidden, error);
        }

        var records = await dbContext.AttendanceRecords
            .Where(a => a.BranchId == targetBranchId && a.AttendanceDate == date)
            .ToListAsync(cancellationToken);

        if (records.Count == 0)
        {
            return (0, false, null);
        }

        dbContext.AttendanceRecords.RemoveRange(records);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (records.Count, false, null);
    }

    private static DateOnly TodayIst() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

    private static bool TryResolveRequiredBranch(
        CallerScope caller,
        Guid? requestedBranchId,
        out Guid targetBranchId,
        out bool forbidden,
        out string? error)
    {
        if (caller.IsAdmin)
        {
            if (!requestedBranchId.HasValue)
            {
                targetBranchId = Guid.Empty;
                forbidden = false;
                error = "branchId is required.";
                return false;
            }

            targetBranchId = requestedBranchId.Value;
            forbidden = false;
            error = null;
            return true;
        }

        if (caller.AssignedBranchIds.Count == 0)
        {
            targetBranchId = Guid.Empty;
            forbidden = true;
            error = null;
            return false;
        }

        if (requestedBranchId.HasValue)
        {
            if (!caller.AssignedBranchIds.Contains(requestedBranchId.Value))
            {
                targetBranchId = Guid.Empty;
                forbidden = true;
                error = null;
                return false;
            }

            targetBranchId = requestedBranchId.Value;
            forbidden = false;
            error = null;
            return true;
        }

        if (caller.AssignedBranchIds.Count > 1)
        {
            targetBranchId = Guid.Empty;
            forbidden = false;
            error = "branchId is required when assigned to multiple branches.";
            return false;
        }

        targetBranchId = caller.AssignedBranchIds[0];
        forbidden = false;
        error = null;
        return true;
    }
}
