using SenseiDesk.API.DTOs.Grading;

namespace SenseiDesk.API.Services;

public interface IBeltRankService
{
    Task<IReadOnlyList<BeltRankDto>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<BeltRankDto?> UpdateAsync(int id, UpdateBeltRankDto dto, CancellationToken cancellationToken = default);
}
