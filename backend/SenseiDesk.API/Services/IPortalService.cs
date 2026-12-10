using SenseiDesk.API.DTOs.Portal;

namespace SenseiDesk.API.Services;

public interface IPortalService
{
    Task<(PortalDashboardDto? Dashboard, bool Forbidden, bool NotFound)> GetDashboardAsync(
        CallerScope caller,
        CancellationToken cancellationToken = default);
}
