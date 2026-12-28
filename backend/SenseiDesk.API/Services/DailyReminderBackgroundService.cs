namespace SenseiDesk.API.Services;

/// <summary>
/// Background hosted service that runs daily at 9:00 AM IST to dispatch automated Email and Web Push reminders.
/// </summary>
public class DailyReminderBackgroundService(
    IServiceScopeFactory scopeFactory,
    ILogger<DailyReminderBackgroundService> logger) : BackgroundService
{
    private static readonly TimeSpan IstOffset = TimeSpan.FromHours(5.5);
    private static readonly TimeSpan TargetIstTimeOfDay = TimeSpan.FromHours(9); // 9:00 AM IST

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("DailyReminderBackgroundService started (scheduled daily at 09:00 IST).");

        while (!stoppingToken.IsCancellationRequested)
        {
            var delay = ComputeDelayUntilNextRunUtc(DateTime.UtcNow);
            logger.LogDebug("Next automated reminder run scheduled in {Delay}.", delay);

            try
            {
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            try
            {
                using var scope = scopeFactory.CreateScope();
                var dispatcher = scope.ServiceProvider.GetRequiredService<IReminderDispatcher>();
                var summary = await dispatcher.RunDailyRemindersAsync(stoppingToken);
                if (summary is null)
                {
                    logger.LogWarning("Skipping scheduled reminder run because another run is already in progress.");
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error during DailyReminderBackgroundService run.");
            }
        }
    }

    private static TimeSpan ComputeDelayUntilNextRunUtc(DateTime utcNow)
    {
        var istNow = utcNow + IstOffset;
        var nextIstRun = istNow.Date + TargetIstTimeOfDay;
        if (istNow >= nextIstRun)
        {
            nextIstRun = nextIstRun.AddDays(1);
        }

        var nextUtcRun = nextIstRun - IstOffset;
        var delay = nextUtcRun - utcNow;
        return delay < TimeSpan.FromSeconds(5) ? TimeSpan.FromSeconds(5) : delay;
    }
}
