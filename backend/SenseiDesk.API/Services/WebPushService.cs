using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.DTOs.Notifications;
using WebPush;

namespace SenseiDesk.API.Services;

/// <summary>
/// Holds the resolved VAPID subject and keypair for the lifetime of the API process.
/// </summary>
public class VapidRuntimeOptions
{
    public string Subject { get; }
    public string PublicKey { get; }
    public string PrivateKey { get; }

    public VapidRuntimeOptions(
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<VapidRuntimeOptions> logger)
    {
        var section = configuration.GetSection("VapidSettings");
        Subject = section["Subject"] ?? "mailto:admin@senseidesk.local";
        var pub = section["PublicKey"]?.Trim();
        var priv = section["PrivateKey"]?.Trim();

        if (string.IsNullOrWhiteSpace(pub) || string.IsNullOrWhiteSpace(priv))
        {
            if (!environment.IsDevelopment())
            {
                throw new InvalidOperationException(
                    "VapidSettings:PublicKey and VapidSettings:PrivateKey must be configured in non-Development environments.");
            }

            var generated = VapidHelper.GenerateVapidKeys();
            PublicKey = generated.PublicKey;
            PrivateKey = generated.PrivateKey;

            logger.LogWarning(
                "VapidSettings keys were empty. Generated ephemeral dev VAPID keypair (private key omitted from logs; configure VapidSettings in appsettings.Development.json to persist subscriptions across restarts). PublicKey: {PublicKey}",
                PublicKey);
        }
        else
        {
            PublicKey = pub;
            PrivateKey = priv;
        }
    }
}

/// <summary>
/// Manages browser Web Push subscriptions and sends VAPID push notifications.
/// </summary>
public class WebPushService(
    AppDbContext dbContext,
    VapidRuntimeOptions vapidOptions,
    ILogger<WebPushService> logger) : IWebPushService
{
    public string GetPublicKey() => vapidOptions.PublicKey;

    private static readonly string[] AllowedExactPushHosts =
    [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com"
    ];

    /// <summary>
    /// Validates that a Web Push endpoint uses HTTPS and targets a known browser push service
    /// to prevent SSRF against localhost, private IPs, or arbitrary internal hosts.
    /// </summary>
    public static bool IsAllowedPushEndpoint(string? endpoint, out string? error)
    {
        error = null;
        if (string.IsNullOrWhiteSpace(endpoint))
        {
            error = "Push endpoint is required.";
            return false;
        }

        if (!Uri.TryCreate(endpoint.Trim(), UriKind.Absolute, out var uri))
        {
            error = "Push endpoint must be a valid absolute URL.";
            return false;
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            error = "Push endpoint must use HTTPS.";
            return false;
        }

        if (!string.IsNullOrEmpty(uri.UserInfo) || (!uri.IsDefaultPort && uri.Port != 443))
        {
            error = "Push endpoint contains disallowed URL components or port.";
            return false;
        }

        var host = uri.DnsSafeHost;
        if (string.IsNullOrWhiteSpace(host) ||
            string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase) ||
            IPAddress.TryParse(host, out _))
        {
            error = "Push endpoint cannot target localhost or IP literals.";
            return false;
        }

        var isAllowed = AllowedExactPushHosts.Any(h => string.Equals(host, h, StringComparison.OrdinalIgnoreCase))
            || host.EndsWith(".push.apple.com", StringComparison.OrdinalIgnoreCase)
            || host.EndsWith(".notify.windows.com", StringComparison.OrdinalIgnoreCase)
            || host.EndsWith(".push.services.mozilla.com", StringComparison.OrdinalIgnoreCase);

        if (!isAllowed)
        {
            error = "Push endpoint host is not an allowlisted browser push service.";
            return false;
        }

        return true;
    }

    public async Task<(bool Conflict, string? Error)> SubscribeAsync(
        Guid userId,
        Guid? studentId,
        PushSubscriptionDto dto,
        CancellationToken cancellationToken = default)
    {
        var endpoint = dto.Endpoint.Trim();
        if (!IsAllowedPushEndpoint(endpoint, out var validationError))
        {
            return (false, validationError);
        }

        var existing = await dbContext.PushSubscriptions
            .FirstOrDefaultAsync(p => p.Endpoint == endpoint, cancellationToken);

        if (existing is not null)
        {
            if (existing.UserId != userId)
            {
                return (true, "This push subscription endpoint is already registered to another account.");
            }

            existing.StudentId = studentId;
            existing.P256dh = dto.Keys.P256dh.Trim();
            existing.Auth = dto.Keys.Auth.Trim();
        }
        else
        {
            dbContext.PushSubscriptions.Add(new PushSubscriptionRecord
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                StudentId = studentId,
                Endpoint = endpoint,
                P256dh = dto.Keys.P256dh.Trim(),
                Auth = dto.Keys.Auth.Trim(),
                CreatedAt = DateTime.UtcNow
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return (false, null);
    }

    public async Task UnsubscribeAsync(
        Guid userId,
        string endpoint,
        CancellationToken cancellationToken = default)
    {
        var trimmed = endpoint.Trim();
        var existing = await dbContext.PushSubscriptions
            .FirstOrDefaultAsync(p => p.Endpoint == trimmed && p.UserId == userId, cancellationToken);

        if (existing is not null)
        {
            dbContext.PushSubscriptions.Remove(existing);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<int> SendToUserAsync(
        Guid userId,
        string title,
        string body,
        string url,
        CancellationToken cancellationToken = default)
    {
        var subscriptions = await dbContext.PushSubscriptions
            .Where(p => p.UserId == userId)
            .ToListAsync(cancellationToken);

        if (subscriptions.Count == 0)
        {
            return 0;
        }

        var vapidDetails = new VapidDetails(vapidOptions.Subject, vapidOptions.PublicKey, vapidOptions.PrivateKey);
        var payload = JsonSerializer.Serialize(new { title, body, url });

        using var client = new WebPushClient();
        var sentCount = 0;
        var expiredSubscriptions = new List<PushSubscriptionRecord>();

        foreach (var sub in subscriptions)
        {
            try
            {
                var pushSubscription = new PushSubscription(sub.Endpoint, sub.P256dh, sub.Auth);
                await client.SendNotificationAsync(pushSubscription, payload, vapidDetails, cancellationToken);
                sentCount++;
            }
            catch (WebPushException ex) when (ex.StatusCode == HttpStatusCode.Gone || ex.StatusCode == HttpStatusCode.NotFound)
            {
                logger.LogInformation("Removing expired push subscription {Endpoint} ({StatusCode})", sub.Endpoint, ex.StatusCode);
                expiredSubscriptions.Add(sub);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to send Web Push notification to user {UserId}", userId);
            }
        }

        if (expiredSubscriptions.Count > 0)
        {
            dbContext.PushSubscriptions.RemoveRange(expiredSubscriptions);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return sentCount;
    }

    public async Task<int> SendNoticeBroadcastAsync(
        Guid? branchId,
        string title,
        string body,
        string url,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.PushSubscriptions
            .AsNoTracking()
            .Where(p => p.User.IsActive && (p.Student == null || p.Student.IsActive));

        if (branchId.HasValue)
        {
            query = query.Where(p =>
                p.Student != null
                    ? p.Student.BranchId == branchId.Value
                    : (p.User.BranchId == branchId.Value ||
                       p.User.InstructorAssignments.Any(a => a.BranchId == branchId.Value)));
        }

        var userIds = await query
            .Select(p => p.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);

        var totalSent = 0;
        foreach (var userId in userIds)
        {
            totalSent += await SendToUserAsync(userId, title, body, url, cancellationToken);
        }

        logger.LogInformation(
            "Notice Web Push broadcast complete: BranchId={BranchId}, TargetUsers={UserCount}, Sent={SentCount}",
            branchId,
            userIds.Count,
            totalSent);

        return totalSent;
    }
}
