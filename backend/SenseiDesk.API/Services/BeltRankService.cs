using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data;
using SenseiDesk.API.DTOs.Grading;

namespace SenseiDesk.API.Services;

public class BeltRankService(AppDbContext dbContext) : IBeltRankService
{
    public async Task<IReadOnlyList<BeltRankDto>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await dbContext.BeltRanks
            .AsNoTracking()
            .OrderBy(b => b.OrderIndex)
            .Select(b => new BeltRankDto
            {
                Id = b.Id,
                Name = b.Name,
                OrderIndex = b.OrderIndex,
                MinClassesRequired = b.MinClassesRequired,
                MinMonthsRequired = b.MinMonthsRequired,
                ColorHex = b.ColorHex,
                SyllabusMarkdown = b.SyllabusMarkdown
            })
            .ToListAsync(cancellationToken);
    }

    public async Task<BeltRankDto?> UpdateAsync(int id, UpdateBeltRankDto dto, CancellationToken cancellationToken = default)
    {
        var belt = await dbContext.BeltRanks.FirstOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (belt is null)
        {
            return null;
        }

        belt.MinClassesRequired = dto.MinClassesRequired;
        belt.MinMonthsRequired = dto.MinMonthsRequired;
        belt.SyllabusMarkdown = string.IsNullOrWhiteSpace(dto.SyllabusMarkdown)
            ? null
            : dto.SyllabusMarkdown.Trim();

        await dbContext.SaveChangesAsync(cancellationToken);

        return new BeltRankDto
        {
            Id = belt.Id,
            Name = belt.Name,
            OrderIndex = belt.OrderIndex,
            MinClassesRequired = belt.MinClassesRequired,
            MinMonthsRequired = belt.MinMonthsRequired,
            ColorHex = belt.ColorHex,
            SyllabusMarkdown = belt.SyllabusMarkdown
        };
    }
}
