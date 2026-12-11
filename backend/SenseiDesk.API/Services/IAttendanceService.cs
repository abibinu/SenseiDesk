using SenseiDesk.API.DTOs.Attendance;

namespace SenseiDesk.API.Services;

public interface IAttendanceService
{
    Task<(IReadOnlyList<AttendanceSheetItemDto>? Items, bool Forbidden, string? Error)> GetDailySheetAsync(
        CallerScope caller,
        Guid? branchId,
        DateOnly date,
        CancellationToken cancellationToken = default);

    Task<(BulkAttendanceResultDto? Result, bool Forbidden, string? Error)> SaveBulkAsync(
        CallerScope caller,
        BulkAttendanceRequestDto dto,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<AbsenteeAlertDto>? Alerts, bool Forbidden, string? Error)> GetAbsenteeAlertsAsync(
        CallerScope caller,
        Guid? branchId,
        int threshold,
        CancellationToken cancellationToken = default);

    Task<(int DeletedCount, bool Forbidden, string? Error)> DeleteByBranchAndDateAsync(
        CallerScope caller,
        Guid? branchId,
        DateOnly date,
        CancellationToken cancellationToken = default);
}
