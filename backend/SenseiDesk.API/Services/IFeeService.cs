using SenseiDesk.API.DTOs.Fees;

namespace SenseiDesk.API.Services;

public interface IFeeService
{
    Task<(IReadOnlyList<FeeRecordDto>? Fees, bool Forbidden)> GetAllAsync(
        CallerScope caller,
        Guid? branchId,
        string? billingMonth,
        string? feeType,
        string? status,
        string? search,
        CancellationToken cancellationToken = default);

    Task<(FeeSummaryDto? Summary, bool Forbidden)> GetSummaryAsync(
        CallerScope caller,
        Guid? branchId,
        string? billingMonth,
        CancellationToken cancellationToken = default);

    Task<(GenerateMonthlyFeesResultDto? Result, bool Forbidden, string? Error)> GenerateMonthlyAsync(
        CallerScope caller,
        GenerateMonthlyFeesDto dto,
        CancellationToken cancellationToken = default);

    Task<(FeeRecordDto? Fee, bool Forbidden, bool Conflict, string? Error)> CreateAsync(
        CallerScope caller,
        CreateFeeDto dto,
        CancellationToken cancellationToken = default);

    Task<(FeeRecordDto? Fee, bool NotFound, bool Forbidden, string? Error)> UpdateAsync(
        CallerScope caller,
        Guid id,
        UpdateFeeDto dto,
        CancellationToken cancellationToken = default);

    Task<(FeeRecordDto? Fee, bool NotFound, bool Forbidden, string? Error)> PayAsync(
        CallerScope caller,
        Guid id,
        PayFeeDto dto,
        CancellationToken cancellationToken = default);

    Task<(byte[]? FileBytes, string? ContentType, string? FileName, bool NotFound, bool Forbidden, string? Error)> GenerateReceiptAsync(
        CallerScope caller,
        Guid id,
        string format,
        CancellationToken cancellationToken = default);

    Task<(bool NotFound, bool Forbidden, bool Conflict, string? Error)> DeleteAsync(
        CallerScope caller,
        Guid id,
        CancellationToken cancellationToken = default);
}
