using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Suggestions;

public record CreateSuggestionDto(
    [Required] string Category,
    [Required, MaxLength(120)] string Subject,
    [Required, MaxLength(1500)] string Message);

public record RespondSuggestionDto(
    [Required] string Status,
    [MaxLength(1500)] string? InstructorReply);

public record SuggestionDto(
    Guid Id,
    Guid StudentId,
    string StudentName,
    string DojoIdCode,
    Guid BranchId,
    string BranchName,
    string Category,
    string Subject,
    string Message,
    string Status,
    string? InstructorReply,
    Guid? RepliedByUserId,
    string? RepliedByName,
    DateTime? RepliedAt,
    DateTime CreatedAt);
