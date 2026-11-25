using SenseiDesk.API.DTOs.Auth;

namespace SenseiDesk.API.Services;

public interface IAuthService
{
    Task<LoginResponseDto?> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default);
    Task<UserProfileDto?> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default);
}

