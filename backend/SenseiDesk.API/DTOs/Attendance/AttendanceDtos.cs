using System.ComponentModel.DataAnnotations;

namespace SenseiDesk.API.DTOs.Attendance;

public class AttendanceSheetItemDto
{
    public Guid StudentId { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string CurrentBeltName { get; set; } = string.Empty;
    public string CurrentBeltColorHex { get; set; } = string.Empty;
    public string? Status { get; set; }
    public DateTime? MarkedAt { get; set; }
}

public class BulkAttendanceEntryDto
{
    [Required]
    public Guid StudentId { get; set; }

    [Required]
    [MaxLength(15)]
    public string Status { get; set; } = string.Empty;
}

public class BulkAttendanceRequestDto
{
    public Guid? BranchId { get; set; }

    [Required]
    public DateOnly AttendanceDate { get; set; }

    [Required]
    [MinLength(1)]
    [MaxLength(500)]
    public List<BulkAttendanceEntryDto> Entries { get; set; } = [];
}

public class BulkAttendanceResultDto
{
    public Guid BranchId { get; set; }
    public DateOnly AttendanceDate { get; set; }
    public int RecordsSaved { get; set; }
}

public class AbsenteeAlertDto
{
    public Guid StudentId { get; set; }
    public string DojoIdCode { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public Guid BranchId { get; set; }
    public string BranchName { get; set; } = string.Empty;
    public string ParentPhone { get; set; } = string.Empty;
    public string EmergencyContact { get; set; } = string.Empty;
    public int ConsecutiveAbsences { get; set; }
    public DateOnly LastAbsentDate { get; set; }
}
