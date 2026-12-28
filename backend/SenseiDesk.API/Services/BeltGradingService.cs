using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.Documents;
using SenseiDesk.API.DTOs.Grading;

namespace SenseiDesk.API.Services;

public class BeltGradingService(AppDbContext dbContext) : IBeltGradingService
{
    public async Task<(IReadOnlyList<EligibilityItemDto>? Items, bool Forbidden)> GetEligibilityAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, branchId, out var scopedBranchIds))
        {
            return (null, true);
        }

        var beltRanks = await dbContext.BeltRanks
            .AsNoTracking()
            .OrderBy(b => b.OrderIndex)
            .ToListAsync(cancellationToken);

        var beltsByOrder = beltRanks.ToDictionary(b => b.OrderIndex);

        var studentsQuery = dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Include(s => s.CurrentBeltRank)
            .Where(s => s.IsActive);

        if (scopedBranchIds is not null)
        {
            studentsQuery = studentsQuery.Where(s => scopedBranchIds.Contains(s.BranchId));
        }

        var students = await studentsQuery
            .OrderBy(s => s.FullName)
            .ToListAsync(cancellationToken);

        if (students.Count == 0)
        {
            return ([], false);
        }

        var studentIds = students.Select(s => s.Id).ToList();
        var attendanceDatesByStudent = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(a =>
                studentIds.Contains(a.StudentId) &&
                (a.Status == AttendanceStatuses.Present || a.Status == AttendanceStatuses.Late))
            .Select(a => new { a.StudentId, a.AttendanceDate })
            .ToListAsync(cancellationToken);

        var attendanceLookup = attendanceDatesByStudent
            .GroupBy(a => a.StudentId)
            .ToDictionary(g => g.Key, g => g.Select(x => x.AttendanceDate).ToList());

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = new List<EligibilityItemDto>();

        foreach (var student in students)
        {
            if (!beltsByOrder.TryGetValue(student.CurrentBeltRank.OrderIndex + 1, out var nextBelt))
            {
                continue;
            }

            var hasPromoted = student.LastBeltPromotionDate.HasValue;
            var baselineDate = student.LastBeltPromotionDate ?? student.JoinedDate;

            var classesAttended = 0;
            if (attendanceLookup.TryGetValue(student.Id, out var dates))
            {
                classesAttended = hasPromoted
                    ? dates.Count(d => d > baselineDate)
                    : dates.Count;
            }

            var monthsCompleted = ComputeCompletedMonths(baselineDate, today);
            var isEligible =
                classesAttended >= nextBelt.MinClassesRequired &&
                monthsCompleted >= nextBelt.MinMonthsRequired;

            items.Add(new EligibilityItemDto
            {
                StudentId = student.Id,
                DojoIdCode = student.DojoIdCode,
                FullName = student.FullName,
                BranchId = student.BranchId,
                BranchName = student.Branch.Name,
                CurrentBeltRankId = student.CurrentBeltRankId,
                CurrentBeltName = student.CurrentBeltRank.Name,
                CurrentBeltColorHex = student.CurrentBeltRank.ColorHex,
                NextBeltRankId = nextBelt.Id,
                NextBeltName = nextBelt.Name,
                NextBeltColorHex = nextBelt.ColorHex,
                BaselineDate = baselineDate,
                ClassesAttended = classesAttended,
                MinClassesRequired = nextBelt.MinClassesRequired,
                MonthsCompleted = monthsCompleted,
                MinMonthsRequired = nextBelt.MinMonthsRequired,
                IsEligible = isEligible
            });
        }

        return (items, false);
    }

    public async Task<(IReadOnlyList<BeltExamDto>? Exams, bool Forbidden)> GetExamsAsync(
        CallerScope caller,
        Guid? branchId,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, branchId, out var scopedBranchIds))
        {
            return (null, true);
        }

        var query = dbContext.BeltExams
            .AsNoTracking()
            .Include(e => e.Branch)
            .AsQueryable();

        if (scopedBranchIds is not null)
        {
            // BranchInstructors can view exams for their assigned branches plus academy-wide (null BranchId) exams.
            query = query.Where(e =>
                (e.BranchId == null && caller.IsAdmin == false && branchId == null) ||
                (e.BranchId.HasValue && scopedBranchIds.Contains(e.BranchId.Value)));
        }

        var exams = await query
            .OrderByDescending(e => e.ExamDate)
            .ThenByDescending(e => e.CreatedAt)
            .Select(e => new BeltExamDto
            {
                Id = e.Id,
                Title = e.Title,
                ExamDate = e.ExamDate,
                BranchId = e.BranchId,
                BranchName = e.Branch != null ? e.Branch.Name : "Academy-Wide",
                ExaminerName = e.ExaminerName,
                Status = e.Status,
                CreatedAt = e.CreatedAt
            })
            .ToListAsync(cancellationToken);

        return (exams, false);
    }

    public async Task<(BeltExamDto? Exam, bool Forbidden, string? Error)> CreateExamAsync(
        CallerScope caller,
        CreateBeltExamDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!caller.IsAdmin)
        {
            if (!dto.BranchId.HasValue || !caller.HasBranchAccess(dto.BranchId.Value))
            {
                return (null, true, null);
            }
        }

        Branch? branch = null;
        if (dto.BranchId.HasValue)
        {
            branch = await dbContext.Branches
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.Id == dto.BranchId.Value && b.IsActive, cancellationToken);

            if (branch is null)
            {
                return (null, false, "The selected branch does not exist or is inactive.");
            }
        }

        var exam = new BeltExam
        {
            Id = Guid.NewGuid(),
            Title = dto.Title.Trim(),
            ExamDate = dto.ExamDate,
            BranchId = dto.BranchId,
            ExaminerName = dto.ExaminerName.Trim(),
            Status = BeltExamStatuses.Scheduled,
            CreatedByUserId = caller.UserId,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.BeltExams.Add(exam);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (new BeltExamDto
        {
            Id = exam.Id,
            Title = exam.Title,
            ExamDate = exam.ExamDate,
            BranchId = exam.BranchId,
            BranchName = branch?.Name ?? "Academy-Wide",
            ExaminerName = exam.ExaminerName,
            Status = exam.Status,
            CreatedAt = exam.CreatedAt
        }, false, null);
    }

    public async Task<(IReadOnlyList<BeltGradingResultDto>? Results, bool NotFound, bool Forbidden)> GetExamResultsAsync(
        CallerScope caller,
        Guid examId,
        CancellationToken cancellationToken = default)
    {
        var exam = await dbContext.BeltExams
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == examId, cancellationToken);

        if (exam is null)
        {
            return (null, true, false);
        }

        if (exam.BranchId.HasValue && !caller.HasBranchAccess(exam.BranchId.Value))
        {
            return (null, false, true);
        }

        var query = dbContext.BeltGradingResults
            .AsNoTracking()
            .Include(r => r.Student)
            .Include(r => r.FromBeltRank)
            .Include(r => r.TargetBeltRank)
            .Where(r => r.BeltExamId == examId);

        if (!caller.IsAdmin)
        {
            query = query.Where(r => caller.AssignedBranchIds.Contains(r.Student.BranchId));
        }

        var results = await query
            .OrderBy(r => r.Student.FullName)
            .Select(r => new BeltGradingResultDto
            {
                Id = r.Id,
                BeltExamId = r.BeltExamId,
                StudentId = r.StudentId,
                DojoIdCode = r.Student.DojoIdCode,
                StudentName = r.Student.FullName,
                FromBeltRankId = r.FromBeltRankId,
                FromBeltName = r.FromBeltRank.Name,
                TargetBeltRankId = r.TargetBeltRankId,
                TargetBeltName = r.TargetBeltRank.Name,
                TargetBeltColorHex = r.TargetBeltRank.ColorHex,
                KihonScore = r.KihonScore,
                KataScore = r.KataScore,
                KumiteScore = r.KumiteScore,
                FitnessScore = r.FitnessScore,
                TotalScore = r.KihonScore + r.KataScore + r.KumiteScore + r.FitnessScore,
                Passed = r.Passed,
                Remarks = r.Remarks,
                CertificateNumber = r.CertificateNumber,
                GradedAt = r.GradedAt
            })
            .ToListAsync(cancellationToken);

        return (results, false, false);
    }

    public async Task<(BeltGradingResultDto? Result, bool NotFound, bool Forbidden, bool Conflict, string? Error)> EvaluateStudentAsync(
        CallerScope caller,
        Guid examId,
        EvaluateStudentDto dto,
        CancellationToken cancellationToken = default)
    {
        var exam = await dbContext.BeltExams
            .FirstOrDefaultAsync(e => e.Id == examId, cancellationToken);

        if (exam is null)
        {
            return (null, true, false, false, null);
        }

        var student = await dbContext.Students
            .Include(s => s.CurrentBeltRank)
            .FirstOrDefaultAsync(s => s.Id == dto.StudentId && s.IsActive, cancellationToken);

        if (student is null)
        {
            return (null, false, false, false, "The selected student does not exist or is inactive.");
        }

        if (!caller.HasBranchAccess(student.BranchId) ||
            (exam.BranchId.HasValue && exam.BranchId.Value != student.BranchId))
        {
            if (!caller.HasBranchAccess(student.BranchId))
            {
                return (null, false, true, false, null);
            }

            return (null, false, false, false, "Student does not belong to this exam's branch.");
        }

        BeltRank? targetBelt;
        if (dto.TargetBeltRankId.HasValue)
        {
            targetBelt = await dbContext.BeltRanks
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.Id == dto.TargetBeltRankId.Value, cancellationToken);
        }
        else
        {
            targetBelt = await dbContext.BeltRanks
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.OrderIndex == student.CurrentBeltRank.OrderIndex + 1, cancellationToken);
        }

        if (targetBelt is null)
        {
            return (null, false, false, false, "Target belt rank could not be resolved.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var result = await dbContext.BeltGradingResults
            .FirstOrDefaultAsync(r => r.BeltExamId == examId && r.StudentId == student.Id, cancellationToken);

        var isCertifiedPassed = result is not null && result.Passed && !string.IsNullOrEmpty(result.CertificateNumber);
        if (isCertifiedPassed)
        {
            if (!dto.Passed || result!.TargetBeltRankId != targetBelt.Id)
            {
                return (
                    null,
                    false,
                    false,
                    true,
                    "A certified passed grading result cannot be flipped to failed or reassigned to a different belt rank in place. Delete the result and re-evaluate.");
            }
        }
        else if (targetBelt.OrderIndex <= student.CurrentBeltRank.OrderIndex)
        {
            return (
                null,
                false,
                false,
                false,
                "Target belt rank must be higher than the student's current belt rank.");
        }

        var fromBelt = student.CurrentBeltRank;
        if (result is null)
        {
            result = new BeltGradingResult
            {
                Id = Guid.NewGuid(),
                BeltExamId = examId,
                StudentId = student.Id,
                FromBeltRankId = student.CurrentBeltRankId,
                TargetBeltRankId = targetBelt.Id
            };
            dbContext.BeltGradingResults.Add(result);
        }
        else
        {
            fromBelt = await dbContext.BeltRanks
                .AsNoTracking()
                .FirstAsync(b => b.Id == result.FromBeltRankId, cancellationToken);
            result.TargetBeltRankId = targetBelt.Id;
        }

        result.KihonScore = dto.KihonScore;
        result.KataScore = dto.KataScore;
        result.KumiteScore = dto.KumiteScore;
        result.FitnessScore = dto.FitnessScore;
        result.Passed = dto.Passed;
        result.Remarks = string.IsNullOrWhiteSpace(dto.Remarks) ? null : dto.Remarks.Trim();
        result.GradedByUserId = caller.UserId;
        result.GradedAt = DateTime.UtcNow;

        // Auto-Promotion Rule: Promote once when Passed == true and CertificateNumber hasn't been issued yet.
        if (dto.Passed && string.IsNullOrEmpty(result.CertificateNumber))
        {
            result.CertificateNumber = await GenerateNextCertificateNumberAsync(exam.ExamDate.Year, cancellationToken);

            // Only advance the student's current rank/date when this exam is not older than their latest promotion.
            if (exam.ExamDate >= (student.LastBeltPromotionDate ?? DateOnly.MinValue))
            {
                student.CurrentBeltRankId = targetBelt.Id;
                student.LastBeltPromotionDate = exam.ExamDate;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (new BeltGradingResultDto
        {
            Id = result.Id,
            BeltExamId = result.BeltExamId,
            StudentId = result.StudentId,
            DojoIdCode = student.DojoIdCode,
            StudentName = student.FullName,
            FromBeltRankId = result.FromBeltRankId,
            FromBeltName = fromBelt.Name,
            TargetBeltRankId = result.TargetBeltRankId,
            TargetBeltName = targetBelt.Name,
            TargetBeltColorHex = targetBelt.ColorHex,
            KihonScore = result.KihonScore,
            KataScore = result.KataScore,
            KumiteScore = result.KumiteScore,
            FitnessScore = result.FitnessScore,
            TotalScore = result.KihonScore + result.KataScore + result.KumiteScore + result.FitnessScore,
            Passed = result.Passed,
            Remarks = result.Remarks,
            CertificateNumber = result.CertificateNumber,
            GradedAt = result.GradedAt
        }, false, false, false, null);
    }

    public async Task<(byte[]? PdfBytes, string? FileName, bool NotFound, bool Forbidden, string? Error)> GenerateCertificatePdfAsync(
        CallerScope caller,
        Guid resultId,
        CancellationToken cancellationToken = default)
    {
        var result = await dbContext.BeltGradingResults
            .AsNoTracking()
            .Include(r => r.BeltExam)
            .Include(r => r.Student)
                .ThenInclude(s => s.Branch)
            .Include(r => r.TargetBeltRank)
            .FirstOrDefaultAsync(r => r.Id == resultId, cancellationToken);

        if (result is null)
        {
            return (null, null, true, false, null);
        }

        if (!caller.HasStudentAccess(result.StudentId, result.Student.BranchId))
        {
            return (null, null, false, true, null);
        }

        if (!result.Passed || string.IsNullOrEmpty(result.CertificateNumber))
        {
            return (null, null, false, false, "Promotion certificate is only available for passed grading results.");
        }

        var document = new PromotionCertificateDocument(
            studentName: result.Student.FullName,
            dojoIdCode: result.Student.DojoIdCode,
            branchName: result.Student.Branch.Name,
            promotedBeltName: result.TargetBeltRank.Name,
            promotedBeltColorHex: result.TargetBeltRank.ColorHex,
            examTitle: result.BeltExam.Title,
            examDate: result.BeltExam.ExamDate,
            certificateNumber: result.CertificateNumber);

        var pdfBytes = document.GeneratePdf();
        var fileName = $"{result.CertificateNumber}.pdf";

        return (pdfBytes, fileName, false, false, null);
    }

    public async Task<(bool NotFound, bool Forbidden)> DeleteExamAsync(
        CallerScope caller,
        Guid examId,
        CancellationToken cancellationToken = default)
    {
        var exam = await dbContext.BeltExams
            .FirstOrDefaultAsync(e => e.Id == examId, cancellationToken);

        if (exam is null)
        {
            return (true, false);
        }

        if (!caller.IsAdmin && (!exam.BranchId.HasValue || !caller.HasBranchAccess(exam.BranchId.Value)))
        {
            return (false, true);
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var results = await dbContext.BeltGradingResults
            .Include(r => r.Student)
            .Where(r => r.BeltExamId == examId)
            .ToListAsync(cancellationToken);

        foreach (var result in results)
        {
            await RevertPromotionIfApplicableAsync(result, cancellationToken);
        }

        if (results.Count > 0)
        {
            dbContext.BeltGradingResults.RemoveRange(results);
        }

        dbContext.BeltExams.Remove(exam);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (false, false);
    }

    public async Task<(bool NotFound, bool Forbidden)> DeleteResultAsync(
        CallerScope caller,
        Guid resultId,
        CancellationToken cancellationToken = default)
    {
        var result = await dbContext.BeltGradingResults
            .Include(r => r.Student)
            .FirstOrDefaultAsync(r => r.Id == resultId, cancellationToken);

        if (result is null)
        {
            return (true, false);
        }

        if (!caller.HasBranchAccess(result.Student.BranchId))
        {
            return (false, true);
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await RevertPromotionIfApplicableAsync(result, cancellationToken);

        dbContext.BeltGradingResults.Remove(result);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        return (false, false);
    }

    private async Task RevertPromotionIfApplicableAsync(
        BeltGradingResult deletedResult,
        CancellationToken cancellationToken)
    {
        if (!deletedResult.Passed || string.IsNullOrEmpty(deletedResult.CertificateNumber))
        {
            return;
        }

        var student = deletedResult.Student;
        if (student.CurrentBeltRankId == deletedResult.TargetBeltRankId)
        {
            student.CurrentBeltRankId = deletedResult.FromBeltRankId;

            var previousPromotionDate = await dbContext.BeltGradingResults
                .AsNoTracking()
                .Include(r => r.BeltExam)
                .Where(r =>
                    r.StudentId == student.Id &&
                    r.Id != deletedResult.Id &&
                    r.BeltExamId != deletedResult.BeltExamId &&
                    r.Passed &&
                    r.CertificateNumber != null)
                .OrderByDescending(r => r.BeltExam.ExamDate)
                .Select(r => (DateOnly?)r.BeltExam.ExamDate)
                .FirstOrDefaultAsync(cancellationToken);

            student.LastBeltPromotionDate = previousPromotionDate;
        }
    }

    private async Task<string> GenerateNextCertificateNumberAsync(int year, CancellationToken cancellationToken)
    {
        // Serialize certificate numbering within the active transaction to prevent concurrent max + 1 collisions.
        await dbContext.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1002);", cancellationToken);

        var prefix = $"SIMAA-{year}-";

        var existingNumbers = await dbContext.BeltGradingResults
            .AsNoTracking()
            .Where(r => r.CertificateNumber != null && r.CertificateNumber.StartsWith(prefix))
            .Select(r => r.CertificateNumber!)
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

    private static int ComputeCompletedMonths(DateOnly startDate, DateOnly endDate)
    {
        if (endDate <= startDate)
        {
            return 0;
        }

        var months = (endDate.Year - startDate.Year) * 12 + (endDate.Month - startDate.Month);
        if (endDate.Day < startDate.Day)
        {
            months--;
        }

        return Math.Max(0, months);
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
}
