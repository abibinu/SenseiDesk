namespace SenseiDesk.API.Utilities;

/// <summary>
/// OS-independent Indian Standard Time (IST, UTC+05:30) clock helper.
/// </summary>
public static class IstClock
{
    public static readonly TimeSpan Offset = TimeSpan.FromHours(5.5);

    public static DateTime Now => ToIst(DateTime.UtcNow);

    public static DateOnly Today => DateOnly.FromDateTime(Now);

    public static DateTime ToIst(DateTime utc)
    {
        var normalizedUtc = utc.Kind == DateTimeKind.Utc
            ? utc
            : DateTime.SpecifyKind(utc, DateTimeKind.Utc);
        return normalizedUtc.Add(Offset);
    }
}
