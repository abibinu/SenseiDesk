using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Portal;
using SenseiDesk.API.Services;

namespace SenseiDesk.API.Controllers;

[ApiController]
[Route("api/portal")]
[Authorize(Roles = UserRoles.Student)]
public class PortalController(IPortalService portalService, ICallerScopeService callerScopeService) : ControllerBase
{
    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(PortalDashboardDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetDashboard(CancellationToken cancellationToken)
    {
        var caller = await callerScopeService.ResolveAsync(User, cancellationToken);
        var (dashboard, forbidden, notFound) = await portalService.GetDashboardAsync(caller, cancellationToken);

        if (forbidden)
        {
            return Problem(
                title: "Forbidden",
                detail: "Your account is not linked to a student profile.",
                statusCode: StatusCodes.Status403Forbidden);
        }

        if (notFound || dashboard is null)
        {
            return Problem(
                title: "Student profile not found",
                detail: "The linked student profile could not be found.",
                statusCode: StatusCodes.Status404NotFound);
        }

        return Ok(dashboard);
    }
}
