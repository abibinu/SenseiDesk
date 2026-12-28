using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace SenseiDesk.API.Services;

/// <summary>
/// Sends transactional HTML emails via MailKit SMTP, or logs cleanly to console in local dev when disabled.
/// </summary>
public class SmtpEmailService(
    IConfiguration configuration,
    IHostEnvironment environment,
    ILogger<SmtpEmailService> logger) : IEmailService
{
    public async Task<(bool Success, string? Error)> SendHtmlEmailAsync(
        string toEmail,
        string toName,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default)
    {
        var section = configuration.GetSection("SmtpSettings");
        var enabled = section.GetValue<bool>("Enabled");
        var host = section["Host"] ?? string.Empty;
        var port = section.GetValue<int?>("Port") ?? 587;
        var useSsl = section.GetValue<bool?>("UseSsl") ?? true;
        var username = section["Username"] ?? string.Empty;
        var password = section["Password"] ?? string.Empty;
        var fromName = section["FromName"] ?? "SenseiDesk – SIMAA Karate";
        var fromEmail = section["FromEmail"] ?? username;

        if (!enabled || string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
        {
            if (!enabled && environment.IsDevelopment())
            {
                logger.LogInformation(
                    "[DEV EMAIL FALLBACK] To: {ToName} <{ToEmail}> | Subject: {Subject} | BodyLength: {Length}",
                    toName,
                    toEmail,
                    subject,
                    htmlBody.Length);
                return (true, null);
            }

            logger.LogWarning(
                "SMTP email skipped for {ToEmail} ({Subject}): SMTP is disabled or credentials are incomplete.",
                toEmail,
                subject);
            return (false, "SMTP not configured");
        }

        try
        {
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(fromName, string.IsNullOrWhiteSpace(fromEmail) ? username : fromEmail));
            message.To.Add(new MailboxAddress(toName, toEmail));
            message.Subject = subject;
            message.Body = new BodyBuilder { HtmlBody = htmlBody }.ToMessageBody();

            using var client = new SmtpClient
            {
                Timeout = 20_000
            };
            SecureSocketOptions socketOption;
            if (port == 465 && useSsl)
            {
                socketOption = SecureSocketOptions.SslOnConnect;
            }
            else if (port == 587 && useSsl)
            {
                socketOption = SecureSocketOptions.StartTls;
            }
            else if (useSsl)
            {
                socketOption = SecureSocketOptions.StartTls;
            }
            else
            {
                if (port == 587)
                {
                    logger.LogWarning(
                        "SmtpSettings:UseSsl is false on port 587; falling back to SecureSocketOptions.Auto. Set UseSsl=true to enforce STARTTLS.");
                }
                socketOption = SecureSocketOptions.Auto;
            }

            await client.ConnectAsync(host, port, socketOption, cancellationToken);
            await client.AuthenticateAsync(username, password, cancellationToken);
            await client.SendAsync(new MailKit.SendRequest(message), cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);

            return (true, null);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send SMTP email to {ToEmail} ({Subject})", toEmail, subject);
            return (false, ex.Message);
        }
    }
}
