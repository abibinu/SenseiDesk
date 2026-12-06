using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Branches;

namespace SenseiDesk.API.Services;

public class BranchService(AppDbContext dbContext) : IBranchService
{
    public async Task<IReadOnlyList<BranchDto>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Branches.AsNoTracking();

        if (!includeInactive)
        {
            query = query.Where(b => b.IsActive);
        }

        return await query
            .OrderBy(b => b.Name)
            .Select(b => new BranchDto
            {
                Id = b.Id,
                Name = b.Name,
                Address = b.Address,
                ContactPhone = b.ContactPhone,
                DefaultMonthlyFee = b.DefaultMonthlyFee,
                IsActive = b.IsActive
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<BranchDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await dbContext.Branches
            .AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new BranchDto
            {
                Id = b.Id,
                Name = b.Name,
                Address = b.Address,
                ContactPhone = b.ContactPhone,
                DefaultMonthlyFee = b.DefaultMonthlyFee,
                IsActive = b.IsActive
            })
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<(BranchDto? Branch, string? Error)> CreateAsync(CreateBranchDto dto, CancellationToken cancellationToken = default)
    {
        var name = dto.Name.Trim();
        var exists = await dbContext.Branches
            .AnyAsync(b => b.Name.ToLower() == name.ToLower(), cancellationToken);

        if (exists)
        {
            return (null, $"A branch named '{name}' already exists.");
        }

        var branch = new Branch
        {
            Id = Guid.NewGuid(),
            Name = name,
            Address = dto.Address.Trim(),
            ContactPhone = dto.ContactPhone.Trim(),
            DefaultMonthlyFee = dto.DefaultMonthlyFee,
            IsActive = true
        };

        dbContext.Branches.Add(branch);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(branch), null);
    }

    public async Task<(BranchDto? Branch, bool NotFound, string? Error)> UpdateAsync(Guid id, UpdateBranchDto dto, CancellationToken cancellationToken = default)
    {
        var branch = await dbContext.Branches.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (branch is null)
        {
            return (null, true, null);
        }

        var name = dto.Name.Trim();
        var duplicateName = await dbContext.Branches
            .AnyAsync(b => b.Id != id && b.Name.ToLower() == name.ToLower(), cancellationToken);

        if (duplicateName)
        {
            return (null, false, $"A branch named '{name}' already exists.");
        }

        branch.Name = name;
        branch.Address = dto.Address.Trim();
        branch.ContactPhone = dto.ContactPhone.Trim();
        branch.DefaultMonthlyFee = dto.DefaultMonthlyFee;
        branch.IsActive = dto.IsActive;

        await dbContext.SaveChangesAsync(cancellationToken);

        return (MapToDto(branch), false, null);
    }

    public async Task<bool> SoftDeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var branch = await dbContext.Branches.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (branch is null)
        {
            return false;
        }

        // Soft delete preserves historical student/attendance/fee references.
        branch.IsActive = false;
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static BranchDto MapToDto(Branch branch) => new()
    {
        Id = branch.Id,
        Name = branch.Name,
        Address = branch.Address,
        ContactPhone = branch.ContactPhone,
        DefaultMonthlyFee = branch.DefaultMonthlyFee,
        IsActive = branch.IsActive
    };
}

