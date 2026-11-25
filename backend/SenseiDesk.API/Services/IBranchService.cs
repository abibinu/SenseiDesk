using SenseiDesk.API.DTOs.Branches;

namespace SenseiDesk.API.Services;

public interface IBranchService
{
    Task<IReadOnlyList<BranchDto>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default);
    Task<BranchDto?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<(BranchDto? Branch, string? Error)> CreateAsync(CreateBranchDto dto, CancellationToken cancellationToken = default);
    Task<(BranchDto? Branch, bool NotFound, string? Error)> UpdateAsync(Guid id, UpdateBranchDto dto, CancellationToken cancellationToken = default);
    Task<bool> SoftDeleteAsync(Guid id, CancellationToken cancellationToken = default);
}

