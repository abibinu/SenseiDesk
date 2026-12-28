using SenseiDesk.API.DTOs.Notifications;

namespace SenseiDesk.API.Services;

public interface IReminderDispatcher
{
    Task<ReminderRunSummaryDto?> RunDailyRemindersAsync(CancellationToken cancellationToken = default);
}
