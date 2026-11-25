namespace SenseiDesk.API.Data.Entities;

/// <summary>
/// Represents a Kyu/Dan belt rank in the academy progression order.
/// </summary>
public class BeltRank
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int OrderIndex { get; set; }
    public int MinClassesRequired { get; set; }
    public int MinMonthsRequired { get; set; }
    public string ColorHex { get; set; } = "#FFFFFF";
    public string? SyllabusMarkdown { get; set; }
}

