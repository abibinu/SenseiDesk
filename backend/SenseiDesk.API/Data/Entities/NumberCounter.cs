namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Monotonic per-key counter used for non-reusable sequential identifiers (e.g., certificate numbers).
/// </summary>
public class NumberCounter
{
    public string Key { get; set; } = string.Empty;
    public int NextValue { get; set; }
}
