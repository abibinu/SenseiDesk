namespace SenseiDesk.API.Services;

public interface IEmailService
{
    Task<(bool Success, string? Error)> SendHtmlEmailAsync(
        string toEmail,
        string toName,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken = default);
}
