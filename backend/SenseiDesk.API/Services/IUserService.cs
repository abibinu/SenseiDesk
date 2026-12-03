using SenseiDesk.API.DTOs.Users;

namespace SenseiDesk.API.Services;

public interface IUserService
{
    Task<IReadOnlyList<StaffUserDto>> GetAllAsync(
        string? role,
        Guid? branchId,
        bool includeInactive,
        CancellationToken cancellationToken = default);

    Task<(StaffUserDto? User, bool Conflict, string? Error)> CreateAsync(
        CreateStaffUserDto dto,
        CancellationToken cancellationToken = default);

    Task<(StaffUserDto? User, bool NotFound, bool Conflict, string? Error)> UpdateAsync(
        Guid id,
        UpdateStaffUserDto dto,
        CancellationToken cancellationToken = default);

    Task<(StaffUserDto? User, bool NotFound, string? Error)> UpdateStatusAsync(
        Guid currentUserId,
        Guid targetUserId,
        bool isActive,
        CancellationToken cancellationToken = default);

    Task<(bool NotFound, string? Error)> ResetPasswordAsync(
        Guid id,
        string newPassword,
        CancellationToken cancellationToken = default);
}
