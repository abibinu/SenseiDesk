using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Infrastructure;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.Documents;
using SenseiDesk.API.DTOs.Fees;
using SenseiDesk.API.Utilities;

namespace SenseiDesk.API.Services;

public class FeeService(AppDbContext dbContext, ILogger<FeeService> logger) : IFeeService
{
    public async Task<(IReadOnlyList<FeeRecordDto>? Fees, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        string? billingMonth,
        string? feeType,
        string? status,
        string? search,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, branchId, out var scopedBranchIds))
        {
            return (null, true);
        }

        var query = BuildFilteredBaseQuery(scopedBranchIds, billingMonth, feeType);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(f =>
                f.Student.FullName.ToLower().Contains(term) ||
                f.Student.DojoIdCode.ToLower().Contains(term));
        }

        var today = IstClock.Today;
        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = status.Trim();
            if (normalizedStatus == FeeStatuses.Overdue)
            {
                query = query.Where(f =>
                    f.Status == FeeStatuses.Overdue ||
                    (f.Status == FeeStatuses.Pending && f.DueDate < today));
            }
            else if (normalizedStatus == FeeStatuses.Pending)
            {
                query = query.Where(f => f.Status == FeeStatuses.Pending && f.DueDate >= today);
            }
            else
            {
                query = query.Where(f => f.Status == normalizedStatus);
            }
        }

        var records = await query
            .OrderByDescending(f => f.DueDate)
            .ThenBy(f => f.Student.FullName)
            .Select(f => new FeeRecordDto
            {
                Id = f.Id,
                StudentId = f.StudentId,
                DojoIdCode = f.Student.DojoIdCode,
                StudentName = f.Student.FullName,
                ParentPhone = f.Student.ParentPhone,
                BranchId = f.BranchId,
                BranchName = f.Branch.Name,
                FeeType = f.FeeType,
                BillingMonth = f.BillingMonth,
                Amount = f.Amount,
                DueDate = f.DueDate,
                Status = f.Status == FeeStatuses.Pending && f.DueDate < today
                    ? FeeStatuses.Overdue
                    : f.Status,
                PaidAt = f.PaidAt,
                PaymentMethod = f.PaymentMethod,
                ReceiptNumber = f.ReceiptNumber,
                Remarks = f.Remarks,
                CreatedAt = f.CreatedAt
            })
            .ToListAsync(cancellationToken);

        return (records, false);
    }

    public async Task<(FeeSummaryDto? Summary, bool Forbidden)> GetSummaryAsync(
        CallerScope caller,
        Guid? branchId,
        string? billingMonth,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, branchId, out var scopedBranchIds))
        {
            return (null, true);
        }

        var today = IstClock.Today;
        var rows = await BuildFilteredBaseQuery(scopedBranchIds, billingMonth, feeType: null)
            .Select(f => new
            {
                f.Amount,
                f.Status,
                f.DueDate
            })
            .ToListAsync(cancellationToken);

        var summary = new FeeSummaryDto();
        foreach (var row in rows)
        {
            var effectiveStatus = row.Status == FeeStatuses.Pending && row.DueDate < today
                ? FeeStatuses.Overdue
                : row.Status;

            if (effectiveStatus == FeeStatuses.Paid)
            {
                summary.TotalCollected += row.Amount;
                summary.PaidCount++;
            }
            else if (effectiveStatus == FeeStatuses.Overdue)
            {
                summary.TotalOverdue += row.Amount;
                summary.OverdueCount++;
            }
            else
            {
                summary.TotalPending += row.Amount;
                summary.PendingCount++;
            }
        }

        return (summary, false);
    }

    public async Task<(GenerateMonthlyFeesResultDto? Result, bool Forbidden, string? Error)> GenerateMonthlyAsync(
        CallerScope caller,
        GenerateMonthlyFeesDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, dto.BranchId, out var scopedBranchIds))
        {
            return (null, true, null);
        }

        var billingMonth = $"{dto.Year:D4}-{dto.Month:D2}";
        var lastDayOfBillingMonth = new DateOnly(dto.Year, dto.Month, DateTime.DaysInMonth(dto.Year, dto.Month));
        // Arrears billing: fees for a training month are due by the 10th of the following month.
        var collectionMonth = new DateOnly(dto.Year, dto.Month, 1).AddMonths(1);
        var dueDate = new DateOnly(collectionMonth.Year, collectionMonth.Month, 10);

        var studentsQuery = dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Where(s => s.IsActive && s.Branch.IsActive && s.JoinedDate <= lastDayOfBillingMonth);

        if (scopedBranchIds is not null)
        {
            studentsQuery = studentsQuery.Where(s => scopedBranchIds.Contains(s.BranchId));
        }

        var activeStudents = await studentsQuery.ToListAsync(cancellationToken);
        if (activeStudents.Count == 0)
        {
            return (new GenerateMonthlyFeesResultDto
            {
                BillingMonth = billingMonth,
                Created = 0,
                Skipped = 0
            }, false, null);
        }

        var studentIds = activeStudents.Select(s => s.Id).ToList();

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var existingStudentIds = await dbContext.FeeRecords
            .AsNoTracking()
            .Where(f =>
                f.FeeType == FeeTypes.Monthly &&
                f.BillingMonth == billingMonth &&
                studentIds.Contains(f.StudentId))
            .Select(f => f.StudentId)
            .ToHashSetAsync(cancellationToken);

        var created = 0;
        var skipped = 0;
        var now = DateTime.UtcNow;

        foreach (var student in activeStudents)
        {
            if (existingStudentIds.Contains(student.Id))
            {
                skipped++;
                continue;
            }

            dbContext.FeeRecords.Add(new FeeRecord
            {
                Id = Guid.NewGuid(),
                StudentId = student.Id,
                BranchId = student.BranchId,
                FeeType = FeeTypes.Monthly,
                BillingMonth = billingMonth,
                Amount = student.Branch.DefaultMonthlyFee,
                DueDate = dueDate,
                Status = FeeStatuses.Pending,
                RecordedByUserId = caller.UserId == Guid.Empty ? null : caller.UserId,
                CreatedAt = now
            });
            created++;
        }

        if (created > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);

        return (new GenerateMonthlyFeesResultDto
        {
            BillingMonth = billingMonth,
            Created = created,
            Skipped = skipped
        }, false, null);
    }

    public async Task<(FeeRecordDto? Fee, bool Forbidden, bool Conflict, string? Error)> CreateAsync(
        CallerScope caller,
        CreateFeeDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!FeeTypes.IsValid(dto.FeeType))
        {
            return (null, false, false, "FeeType must be Monthly, Admission, BeltExam, Tournament, or Other.");
        }

        var student = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .FirstOrDefaultAsync(s => s.Id == dto.StudentId, cancellationToken);

        if (student is null)
        {
            return (null, false, false, "The specified student does not exist.");
        }

        if (!caller.HasBranchAccess(student.BranchId))
        {
            return (null, true, false, null);
        }

        string? billingMonth = null;
        if (dto.FeeType == FeeTypes.Monthly)
        {
            if (string.IsNullOrWhiteSpace(dto.BillingMonth))
            {
                return (null, false, false, "BillingMonth (yyyy-MM) is required for Monthly fees.");
            }

            billingMonth = dto.BillingMonth.Trim();
            var duplicateMonthly = await dbContext.FeeRecords
                .AnyAsync(f =>
                    f.StudentId == student.Id &&
                    f.FeeType == FeeTypes.Monthly &&
                    f.BillingMonth == billingMonth, cancellationToken);

            if (duplicateMonthly)
            {
                return (null, false, true, $"A Monthly fee for {student.FullName} in {billingMonth} already exists.");
            }
        }

        var fee = new FeeRecord
        {
            Id = Guid.NewGuid(),
            StudentId = student.Id,
            BranchId = student.BranchId,
            FeeType = dto.FeeType,
            BillingMonth = billingMonth,
            Amount = dto.Amount,
            DueDate = dto.DueDate,
            Status = FeeStatuses.Pending,
            Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim(),
            RecordedByUserId = caller.UserId == Guid.Empty ? null : caller.UserId,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.FeeRecords.Add(fee);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(fee, student, student.Branch), false, false, null);
    }

    public async Task<(FeeRecordDto? Fee, bool NotFound, bool Forbidden, string? Error)> UpdateAsync(
        CallerScope caller,
        Guid id,
        UpdateFeeDto dto,
        CancellationToken cancellationToken = default)
    {
        var fee = await dbContext.FeeRecords
            .Include(f => f.Student)
            .Include(f => f.Branch)
            .FirstOrDefaultAsync(f => f.Id == id, cancellationToken);

        if (fee is null)
        {
            return (null, true, false, null);
        }

        if (!caller.HasBranchAccess(fee.BranchId))
        {
            return (null, false, true, null);
        }

        if (fee.Status == FeeStatuses.Paid)
        {
            return (null, false, false, "Paid fee records cannot be edited.");
        }

        fee.Amount = dto.Amount;
        fee.DueDate = dto.DueDate;
        fee.Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(fee, fee.Student, fee.Branch), false, false, null);
    }

    public async Task<(FeeRecordDto? Fee, bool NotFound, bool Forbidden, string? Error)> PayAsync(
        CallerScope caller,
        Guid id,
        PayFeeDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!PaymentMethods.IsValid(dto.PaymentMethod))
        {
            return (null, false, false, "PaymentMethod must be Cash or UPI.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var fee = await dbContext.FeeRecords
            .Include(f => f.Student)
            .Include(f => f.Branch)
            .FirstOrDefaultAsync(f => f.Id == id, cancellationToken);

        if (fee is null)
        {
            return (null, true, false, null);
        }

        if (!caller.HasBranchAccess(fee.BranchId))
        {
            return (null, false, true, null);
        }

        if (fee.Status == FeeStatuses.Paid)
        {
            return (null, false, false, "This fee record has already been paid.");
        }

        var now = DateTime.UtcNow;
        fee.Status = FeeStatuses.Paid;
        fee.PaidAt = now;
        fee.PaymentMethod = dto.PaymentMethod;
        fee.RecordedByUserId = caller.UserId == Guid.Empty ? null : caller.UserId;
        if (!string.IsNullOrWhiteSpace(dto.Remarks))
        {
            fee.Remarks = dto.Remarks.Trim();
        }

        fee.ReceiptNumber = await GenerateNextReceiptNumberAsync(IstClock.ToIst(now).Year, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (MapToDto(fee, fee.Student, fee.Branch), false, false, null);
    }

    public async Task<(byte[]? FileBytes, string? ContentType, string? FileName, bool NotFound, bool Forbidden, string? Error)> GenerateReceiptAsync(
        CallerScope caller,
        Guid id,
        string format,
        CancellationToken cancellationToken = default)
    {
        var normalizedFormat = string.IsNullOrWhiteSpace(format)
            ? "pdf"
            : format.Trim().ToLowerInvariant();

        if (normalizedFormat is not ("pdf" or "png"))
        {
            return (null, null, null, false, false, "Format must be 'pdf' or 'png'.");
        }

        var fee = await dbContext.FeeRecords
            .AsNoTracking()
            .Include(f => f.Student)
            .Include(f => f.Branch)
            .Include(f => f.RecordedByUser)
            .FirstOrDefaultAsync(f => f.Id == id, cancellationToken);

        if (fee is null)
        {
            return (null, null, null, true, false, null);
        }

        if (!caller.HasStudentAccess(fee.StudentId, fee.BranchId))
        {
            return (null, null, null, false, true, null);
        }

        if (fee.Status != FeeStatuses.Paid || string.IsNullOrEmpty(fee.ReceiptNumber) || !fee.PaidAt.HasValue)
        {
            return (null, null, null, false, false, "Receipt is only available for paid fee records.");
        }

        var recordedByName = fee.RecordedByUser?.FullName ?? "Dojo Office";

        var document = new FeeReceiptDocument(
            receiptNumber: fee.ReceiptNumber,
            paidAtUtc: fee.PaidAt.Value,
            studentName: fee.Student.FullName,
            branchName: fee.Branch.Name,
            feeType: fee.FeeType,
            billingMonth: fee.BillingMonth,
            amount: fee.Amount,
            remarks: fee.Remarks,
            recordedByName: recordedByName,
            logger: logger);

        if (normalizedFormat == "png")
        {
            var pngBytes = document.GenerateImages(new ImageGenerationSettings
            {
                ImageFormat = ImageFormat.Png,
                RasterDpi = 300
            }).First();

            return (pngBytes, "image/png", $"SIMAA_Receipt_{fee.ReceiptNumber}.png", false, false, null);
        }

        var pdfBytes = document.GeneratePdf();
        return (pdfBytes, "application/pdf", $"SIMAA_Receipt_{fee.ReceiptNumber}.pdf", false, false, null);
    }

    public async Task<(bool NotFound, bool Forbidden, bool Conflict, string? Error)> DeleteAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var fee = await dbContext.FeeRecords
            .FirstOrDefaultAsync(f => f.Id == id, cancellationToken);

        if (fee is null)
        {
            return (true, false, false, null);
        }

        if (!caller.HasBranchAccess(fee.BranchId))
        {
            return (false, true, false, null);
        }

        if (fee.Status == FeeStatuses.Paid)
        {
            return (false, false, true, "Paid fee records cannot be deleted to preserve the receipt audit trail.");
        }

        dbContext.FeeRecords.Remove(fee);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (false, false, false, null);
    }

    private IQueryable<FeeRecord> BuildFilteredBaseQuery(
        IReadOnlyList<Guid>? scopedBranchIds,
        string? billingMonth,
        string? feeType)
    {
        var query = dbContext.FeeRecords
            .AsNoTracking()
            .Include(f => f.Student)
            .Include(f => f.Branch)
            .AsQueryable();

        if (scopedBranchIds is not null)
        {
            query = query.Where(f => scopedBranchIds.Contains(f.BranchId));
        }

        if (!string.IsNullOrWhiteSpace(billingMonth))
        {
            var month = billingMonth.Trim();
            if (DateOnly.TryParseExact($"{month}-01", "yyyy-MM-dd", null, System.Globalization.DateTimeStyles.None, out var monthStart))
            {
                var monthEnd = monthStart.AddMonths(1).AddDays(-1);
                query = query.Where(f =>
                    f.BillingMonth == month ||
                    (f.BillingMonth == null && f.DueDate >= monthStart && f.DueDate <= monthEnd));
            }
            else
            {
                query = query.Where(f => f.BillingMonth == month);
            }
        }

        if (!string.IsNullOrWhiteSpace(feeType))
        {
            var type = feeType.Trim();
            query = query.Where(f => f.FeeType == type);
        }

        return query;
    }

    private async Task<string> GenerateNextReceiptNumberAsync(int year, CancellationToken cancellationToken)
    {
        // Serialize receipt numbering within the active transaction to prevent concurrent max + 1 collisions.
        await dbContext.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1001);", cancellationToken);

        var prefix = $"SIMAA-RCP-{year}-";

        var existingNumbers = await dbContext.FeeRecords
            .AsNoTracking()
            .Where(f => f.ReceiptNumber != null && f.ReceiptNumber.StartsWith(prefix))
            .Select(f => f.ReceiptNumber!)
            .ToListAsync(cancellationToken);

        var maxSeq = 0;
        foreach (var number in existingNumbers)
        {
            var suffix = number[prefix.Length..];
            if (int.TryParse(suffix, out var seq) && seq > maxSeq)
            {
                maxSeq = seq;
            }
        }

        return $"{prefix}{maxSeq + 1:D4}";
    }

    private static bool TryResolveBranchFilter(
        CallerScope caller,
        Guid? requestedBranchId,
        out IReadOnlyList<Guid>? scopedBranchIds)
    {
        if (caller.IsAdmin)
        {
            scopedBranchIds = requestedBranchId.HasValue ? [requestedBranchId.Value] : null;
            return true;
        }

        if (caller.AssignedBranchIds.Count == 0)
        {
            scopedBranchIds = null;
            return false;
        }

        if (requestedBranchId.HasValue)
        {
            if (!caller.AssignedBranchIds.Contains(requestedBranchId.Value))
            {
                scopedBranchIds = null;
                return false;
            }

            scopedBranchIds = [requestedBranchId.Value];
            return true;
        }

        scopedBranchIds = caller.AssignedBranchIds;
        return true;
    }

    private static FeeRecordDto MapToDto(FeeRecord fee, Student student, Branch branch)
    {
        var today = IstClock.Today;
        var effectiveStatus = fee.Status == FeeStatuses.Pending && fee.DueDate < today
            ? FeeStatuses.Overdue
            : fee.Status;

        return new FeeRecordDto
        {
            Id = fee.Id,
            StudentId = fee.StudentId,
            DojoIdCode = student.DojoIdCode,
            StudentName = student.FullName,
            ParentPhone = student.ParentPhone,
            BranchId = fee.BranchId,
            BranchName = branch.Name,
            FeeType = fee.FeeType,
            BillingMonth = fee.BillingMonth,
            Amount = fee.Amount,
            DueDate = fee.DueDate,
            Status = effectiveStatus,
            PaidAt = fee.PaidAt,
            PaymentMethod = fee.PaymentMethod,
            ReceiptNumber = fee.ReceiptNumber,
            Remarks = fee.Remarks,
            CreatedAt = fee.CreatedAt
        };
    }
}
