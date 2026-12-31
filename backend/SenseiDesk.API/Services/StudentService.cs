using Microsoft.EntityFrameworkCore;
using QRCoder;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Students;

namespace SenseiDesk.API.Services;

public class StudentService(AppDbContext dbContext) : IStudentService
{
    public async Task<(IReadOnlyList<StudentDto>? Students, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        int? beltRankId,
        string? search,
        bool? isActive,
        CancellationToken cancellationToken = default)
    {
        if (!TryResolveBranchFilter(caller, branchId, out var scopedBranchIds))
        {
            return (null, true);
        }

        var query = dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Include(s => s.CurrentBeltRank)
            .AsQueryable();

        if (scopedBranchIds is not null)
        {
            query = query.Where(s => scopedBranchIds.Contains(s.BranchId));
        }

        if (beltRankId.HasValue)
        {
            query = query.Where(s => s.CurrentBeltRankId == beltRankId.Value);
        }

        if (isActive.HasValue)
        {
            query = query.Where(s => s.IsActive == isActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(s =>
                s.FullName.ToLower().Contains(term) ||
                s.DojoIdCode.ToLower().Contains(term) ||
                s.ParentPhone.Contains(term));
        }

        var students = await query
            .OrderBy(s => s.FullName)
            .Select(s => new StudentDto
            {
                Id = s.Id,
                DojoIdCode = s.DojoIdCode,
                BranchId = s.BranchId,
                BranchName = s.Branch.Name,
                CurrentBeltRankId = s.CurrentBeltRankId,
                CurrentBeltName = s.CurrentBeltRank.Name,
                CurrentBeltColorHex = s.CurrentBeltRank.ColorHex,
                FullName = s.FullName,
                DateOfBirth = s.DateOfBirth,
                Gender = s.Gender,
                WeightKg = s.WeightKg,
                ParentPhone = s.ParentPhone,
                EmergencyContact = s.EmergencyContact,
                MedicalNotes = s.MedicalNotes,
                PhotoUrl = s.PhotoUrl,
                IsActive = s.IsActive,
                JoinedDate = s.JoinedDate,
                HasPortalAccount = dbContext.Users.Any(u => u.StudentId == s.Id),
                PortalEmail = dbContext.Users
                    .Where(u => u.StudentId == s.Id)
                    .Select(u => u.Email)
                    .FirstOrDefault()
            })
            .ToListAsync(cancellationToken);

        return (students, false);
    }

    public async Task<(StudentDto? Student, bool NotFound, bool Forbidden)> GetByIdAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .AsNoTracking()
            .Include(s => s.Branch)
            .Include(s => s.CurrentBeltRank)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (student is null)
        {
            return (null, true, false);
        }

        if (!CanAccessBranch(caller, student.BranchId))
        {
            return (null, false, true);
        }

        var portalEmail = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.StudentId == id)
            .Select(u => u.Email)
            .FirstOrDefaultAsync(cancellationToken);

        return (MapToDto(student, portalEmail), false, false);
    }

    public async Task<(byte[]? PngBytes, string? DojoIdCode, bool NotFound, bool Forbidden)> GetQrCodePngAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .AsNoTracking()
            .Where(s => s.Id == id)
            .Select(s => new { s.BranchId, s.DojoIdCode })
            .FirstOrDefaultAsync(cancellationToken);

        if (student is null)
        {
            return (null, null, true, false);
        }

        if (!caller.HasStudentAccess(id, student.BranchId))
        {
            return (null, null, false, true);
        }

        using var qrGenerator = new QRCodeGenerator();
        using var qrData = qrGenerator.CreateQrCode(student.DojoIdCode, QRCodeGenerator.ECCLevel.Q);
        var pngQr = new PngByteQRCode(qrData);
        var bytes = pngQr.GetGraphic(10);

        return (bytes, student.DojoIdCode, false, false);
    }

    public async Task<(StudentDto? Student, bool Forbidden, string? Error)> CreateAsync(
        CallerScope caller,
        CreateStudentDto dto,
        CancellationToken cancellationToken = default)
    {
        if (!CanAccessBranch(caller, dto.BranchId))
        {
            return (null, true, null);
        }

        var branch = await dbContext.Branches
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == dto.BranchId && b.IsActive, cancellationToken);

        if (branch is null)
        {
            return (null, false, "The specified branch does not exist or is inactive.");
        }

        var beltRank = await dbContext.BeltRanks
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == dto.CurrentBeltRankId, cancellationToken);

        if (beltRank is null)
        {
            return (null, false, "The specified belt rank does not exist.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var dojoIdCode = await GenerateNextDojoIdCodeAsync(cancellationToken);

        var student = new Student
        {
            Id = Guid.NewGuid(),
            DojoIdCode = dojoIdCode,
            BranchId = dto.BranchId,
            CurrentBeltRankId = dto.CurrentBeltRankId,
            FullName = dto.FullName.Trim(),
            DateOfBirth = dto.DateOfBirth,
            Gender = dto.Gender.Trim(),
            WeightKg = dto.WeightKg,
            ParentPhone = dto.ParentPhone.Trim(),
            EmergencyContact = dto.EmergencyContact.Trim(),
            MedicalNotes = string.IsNullOrWhiteSpace(dto.MedicalNotes) ? null : dto.MedicalNotes.Trim(),
            PhotoUrl = string.IsNullOrWhiteSpace(dto.PhotoUrl) ? null : dto.PhotoUrl.Trim(),
            IsActive = true,
            JoinedDate = dto.JoinedDate ?? DateOnly.FromDateTime(DateTime.UtcNow)
        };

        dbContext.Students.Add(student);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        student.Branch = branch;
        student.CurrentBeltRank = beltRank;

        return (MapToDto(student), false, null);
    }

    public async Task<(StudentDto? Student, bool NotFound, bool Forbidden, string? Error)> UpdateAsync(
        CallerScope caller,
        Guid id,
        UpdateStudentDto dto,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (student is null)
        {
            return (null, true, false, null);
        }

        if (!CanAccessBranch(caller, student.BranchId) || !CanAccessBranch(caller, dto.BranchId))
        {
            return (null, false, true, null);
        }

        var branch = await dbContext.Branches
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == dto.BranchId && b.IsActive, cancellationToken);

        if (branch is null)
        {
            return (null, false, false, "The specified branch does not exist or is inactive.");
        }

        var beltRank = await dbContext.BeltRanks
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == dto.CurrentBeltRankId, cancellationToken);

        if (beltRank is null)
        {
            return (null, false, false, "The specified belt rank does not exist.");
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var branchChanged = student.BranchId != dto.BranchId;

        student.BranchId = dto.BranchId;
        student.CurrentBeltRankId = dto.CurrentBeltRankId;
        student.FullName = dto.FullName.Trim();
        student.DateOfBirth = dto.DateOfBirth;
        student.Gender = dto.Gender.Trim();
        student.WeightKg = dto.WeightKg;
        student.ParentPhone = dto.ParentPhone.Trim();
        student.EmergencyContact = dto.EmergencyContact.Trim();
        student.MedicalNotes = string.IsNullOrWhiteSpace(dto.MedicalNotes) ? null : dto.MedicalNotes.Trim();
        student.PhotoUrl = string.IsNullOrWhiteSpace(dto.PhotoUrl) ? null : dto.PhotoUrl.Trim();
        if (dto.JoinedDate.HasValue && dto.JoinedDate.Value != default)
        {
            student.JoinedDate = dto.JoinedDate.Value;
        }

        var portalUser = await dbContext.Users
            .FirstOrDefaultAsync(u => u.StudentId == id, cancellationToken);
        if (portalUser is not null)
        {
            portalUser.FullName = student.FullName;
            portalUser.PhoneNumber = student.ParentPhone;
            if (branchChanged)
            {
                portalUser.BranchId = dto.BranchId;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        student.Branch = branch;
        student.CurrentBeltRank = beltRank;

        return (MapToDto(student, portalUser?.Email), false, false, null);
    }

    public async Task<(StudentDto? Student, bool NotFound, bool Forbidden)> UpdateStatusAsync(
        CallerScope caller,
        Guid id,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .Include(s => s.Branch)
            .Include(s => s.CurrentBeltRank)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (student is null)
        {
            return (null, true, false);
        }

        if (!CanAccessBranch(caller, student.BranchId))
        {
            return (null, false, true);
        }

        student.IsActive = isActive;

        var portalUser = await dbContext.Users
            .FirstOrDefaultAsync(u => u.StudentId == id, cancellationToken);
        if (portalUser is not null)
        {
            portalUser.IsActive = isActive;
            if (!isActive)
            {
                // Bump TokenVersion so unexpired JWTs remain invalid if the student is reactivated later.
                portalUser.TokenVersion++;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(student, portalUser?.Email), false, false);
    }

    private async Task<string> GenerateNextDojoIdCodeAsync(CancellationToken cancellationToken)
    {
        // Serialize Dojo ID numbering within the active transaction to prevent concurrent max + 1 collisions.
        await dbContext.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock(1003);", cancellationToken);

        var year = DateTime.UtcNow.Year;
        var prefix = $"SD-{year}-";

        var existingCodes = await dbContext.Students
            .AsNoTracking()
            .Where(s => s.DojoIdCode.StartsWith(prefix))
            .Select(s => s.DojoIdCode)
            .ToListAsync(cancellationToken);

        var maxSeq = 0;
        foreach (var code in existingCodes)
        {
            var suffix = code[prefix.Length..];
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

    private static bool CanAccessBranch(CallerScope caller, Guid targetBranchId) =>
        caller.HasBranchAccess(targetBranchId);

    public async Task<(PortalAccountDto? Account, bool NotFound, bool Forbidden, bool Conflict, string? Error)> CreatePortalAccountAsync(
        CallerScope caller,
        Guid studentId,
        CreatePortalAccountDto dto,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == studentId, cancellationToken);

        if (student is null)
        {
            return (null, true, false, false, null);
        }

        if (!CanAccessBranch(caller, student.BranchId))
        {
            return (null, false, true, false, null);
        }

        var alreadyLinked = await dbContext.Users
            .AnyAsync(u => u.StudentId == studentId, cancellationToken);
        if (alreadyLinked)
        {
            return (null, false, false, true, "This student already has a portal account.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var emailTaken = await dbContext.Users
            .AnyAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);
        if (emailTaken)
        {
            return (null, false, false, true, "A user with this email address already exists.");
        }

        var portalUser = new User
        {
            Id = Guid.NewGuid(),
            FullName = student.FullName,
            Email = normalizedEmail,
            PhoneNumber = student.ParentPhone,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
            Role = UserRoles.Student,
            BranchId = student.BranchId,
            StudentId = student.Id,
            IsActive = student.IsActive,
            TokenVersion = 1,
            CreatedAt = DateTime.UtcNow
        };

        dbContext.Users.Add(portalUser);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (new PortalAccountDto(student.Id, portalUser.Email), false, false, false, null);
    }

    public async Task<(PortalAccountDto? Account, bool NotFound, bool Forbidden, bool Conflict, string? Error)> UpdatePortalAccountAsync(
        CallerScope caller,
        Guid studentId,
        UpdatePortalAccountDto dto,
        CancellationToken cancellationToken = default)
    {
        var student = await dbContext.Students
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == studentId, cancellationToken);

        if (student is null)
        {
            return (null, true, false, false, null);
        }

        if (!CanAccessBranch(caller, student.BranchId))
        {
            return (null, false, true, false, null);
        }

        var portalUser = await dbContext.Users
            .FirstOrDefaultAsync(u => u.StudentId == studentId, cancellationToken);

        if (portalUser is null)
        {
            return (null, false, false, false, "This student does not have a portal account yet.");
        }

        var normalizedEmail = dto.Email.Trim().ToLowerInvariant();
        var emailTaken = await dbContext.Users
            .AnyAsync(u => u.Id != portalUser.Id && u.Email.ToLower() == normalizedEmail, cancellationToken);
        if (emailTaken)
        {
            return (null, false, false, true, "A user with this email address already exists.");
        }

        portalUser.Email = normalizedEmail;
        if (!string.IsNullOrWhiteSpace(dto.Password))
        {
            portalUser.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
            portalUser.TokenVersion++;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return (new PortalAccountDto(student.Id, portalUser.Email), false, false, false, null);
    }

    private static StudentDto MapToDto(Student student, string? portalEmail = null) => new()
    {
        Id = student.Id,
        DojoIdCode = student.DojoIdCode,
        BranchId = student.BranchId,
        BranchName = student.Branch.Name,
        CurrentBeltRankId = student.CurrentBeltRankId,
        CurrentBeltName = student.CurrentBeltRank.Name,
        CurrentBeltColorHex = student.CurrentBeltRank.ColorHex,
        FullName = student.FullName,
        DateOfBirth = student.DateOfBirth,
        Gender = student.Gender,
        WeightKg = student.WeightKg,
        ParentPhone = student.ParentPhone,
        EmergencyContact = student.EmergencyContact,
        MedicalNotes = student.MedicalNotes,
        PhotoUrl = student.PhotoUrl,
        IsActive = student.IsActive,
        JoinedDate = student.JoinedDate,
        HasPortalAccount = portalEmail is not null,
        PortalEmail = portalEmail
    };
}
