using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Notices;

public record NoticeDto(
    int Id,
    string Title,
    string Content,
    string Category,
    Guid? BranchId,
    string? BranchName,
    bool IsPinned,
    Guid CreatedByUserId,
    string CreatedByName,
    DateTime CreatedAt);

public class CreateNoticeDto
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(4000)]
    public string Content { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Category { get; set; } = "General";

    public Guid? BranchId { get; set; }

    public bool IsPinned { get; set; }
}
