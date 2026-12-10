namespace SenseiDesk.API.DTOs.Portal;

public record PortalStudentProfileDto(
    Guid Id,
    string DojoIdCode,
    string FullName,
    Guid BranchId,
    string BranchName,
    int CurrentBeltRankId,
    string CurrentBeltName,
    string CurrentBeltColorHex,
    DateOnly JoinedDate,
    DateOnly? LastBeltPromotionDate,
    string ParentPhone,
    string EmergencyContact);

public record PortalEligibilityDto(
    int? NextBeltRankId,
    string? NextBeltName,
    string? NextBeltColorHex,
    int ClassesAttended,
    int MinClassesRequired,
    int MonthsCompleted,
    int MinMonthsRequired,
    bool IsEligible,
    string? SyllabusMarkdown);

public record PortalAttendanceRecordDto(
    Guid Id,
    DateOnly AttendanceDate,
    string Status,
    DateTime MarkedAt);

public record PortalAttendanceSummaryDto(
    int TotalClasses,
    int PresentCount,
    int LateCount,
    int AbsentCount,
    int ConsecutiveAbsences,
    double AttendanceRatePercent,
    IReadOnlyList<PortalAttendanceRecordDto> RecentRecords);

public record PortalFeeItemDto(
    Guid Id,
    string FeeType,
    string? BillingMonth,
    decimal Amount,
    DateOnly DueDate,
    string Status,
    string? PaymentMethod,
    DateTime? PaidAt,
    string? ReceiptNumber,
    string? Remarks);

public record PortalPromotionItemDto(
    Guid ResultId,
    string ExamTitle,
    DateOnly ExamDate,
    string PromotedBeltName,
    string PromotedBeltColorHex,
    decimal TotalScore,
    string? CertificateNumber);

public record PortalDashboardDto(
    PortalStudentProfileDto Profile,
    PortalEligibilityDto Eligibility,
    PortalAttendanceSummaryDto AttendanceSummary,
    IReadOnlyList<PortalFeeItemDto> Fees,
    IReadOnlyList<PortalPromotionItemDto> Promotions);
