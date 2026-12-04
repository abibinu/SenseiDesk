using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data;

/// <summary>
/// Seeds foundational lookup data (11-step SIMAA BeltRank progression) and default Chief Instructor accounts.
/// </summary>
public static class DbSeeder
{
    private static List<BeltRank> GetCanonicalBeltRanks() =>
    [
        new() { Name = "White", OrderIndex = 1, MinClassesRequired = 0, MinMonthsRequired = 0, ColorHex = "#F8FAFC" },
        new() { Name = "Yellow", OrderIndex = 2, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#FACC15" },
        new() { Name = "Orange", OrderIndex = 3, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#F97316" },
        new() { Name = "Green", OrderIndex = 4, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#16A34A" },
        new() { Name = "Blue", OrderIndex = 5, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#2563EB" },
        new() { Name = "Purple", OrderIndex = 6, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#7E22CE" },
        new() { Name = "Brown III", OrderIndex = 7, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#92400E" },
        new() { Name = "Brown II", OrderIndex = 8, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#78350F" },
        new() { Name = "Brown I", OrderIndex = 9, MinClassesRequired = 12, MinMonthsRequired = 4, ColorHex = "#451A03" },
        new() { Name = "Black 1st Dan", OrderIndex = 10, MinClassesRequired = 40, MinMonthsRequired = 12, ColorHex = "#0F172A" },
        new() { Name = "Black 2nd Dan", OrderIndex = 11, MinClassesRequired = 80, MinMonthsRequired = 24, ColorHex = "#020617" }
    ];

    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");

        try
        {
            if (!await dbContext.Database.CanConnectAsync())
            {
                logger.LogWarning("Database is not reachable during startup; skipping seeding.");
                return;
            }

            if (!await dbContext.BeltRanks.AnyAsync())
            {
                dbContext.BeltRanks.AddRange(GetCanonicalBeltRanks());
                await dbContext.SaveChangesAsync();
                logger.LogInformation("Seeded 11 SIMAA belt ranks (White to Black 2nd Dan).");
            }
            else
            {
                await ReconcileAndSyncBeltRanksAsync(dbContext, logger);
            }

            if (!await dbContext.Users.AnyAsync())
            {
                var adminEmail = configuration["Seed:AdminEmail"] ?? "admin@senseidesk.local";
                var adminPassword = configuration["Seed:AdminPassword"] ?? "SenseiDesk@2026!";

                var chiefInstructor = new User
                {
                    Id = Guid.NewGuid(),
                    FullName = "Chief Instructor",
                    Email = adminEmail.Trim().ToLowerInvariant(),
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(adminPassword),
                    Role = UserRoles.ChiefInstructor,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };

                dbContext.Users.Add(chiefInstructor);
                await dbContext.SaveChangesAsync();
                logger.LogInformation("Seeded default Chief Instructor account ({Email}).", chiefInstructor.Email);
            }

            const string hanshiEmail = "hanshi.shaju@senseidesk.local";
            if (!await dbContext.Users.AnyAsync(u => u.Email.ToLower() == hanshiEmail))
            {
                var defaultPassword = configuration["Seed:AdminPassword"] ?? "SenseiDesk@2026!";
                var hanshi = new User
                {
                    Id = Guid.NewGuid(),
                    FullName = "Hanshi Shaju Paul",
                    Email = hanshiEmail,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(defaultPassword),
                    Role = UserRoles.ChiefInstructor,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow
                };

                dbContext.Users.Add(hanshi);
                await dbContext.SaveChangesAsync();
                logger.LogInformation("Seeded Chief Instructor account for Hanshi Shaju Paul ({Email}).", hanshi.Email);
            }

            // Backfill InstructorAssignments for any BranchInstructor that only has legacy User.BranchId set.
            var legacyInstructors = await dbContext.Users
                .Include(u => u.InstructorAssignments)
                .Where(u => u.BranchId != null && !u.InstructorAssignments.Any())
                .ToListAsync();

            if (legacyInstructors.Count > 0)
            {
                foreach (var instructor in legacyInstructors)
                {
                    dbContext.InstructorAssignments.Add(new InstructorAssignment
                    {
                        Id = Guid.NewGuid(),
                        UserId = instructor.Id,
                        BranchId = instructor.BranchId!.Value
                    });
                }

                await dbContext.SaveChangesAsync();
                logger.LogInformation("Backfilled InstructorAssignments for {Count} instructor(s).", legacyInstructors.Count);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipping database seeding (ensure migrations have been applied).");
        }
    }

    /// <summary>
    /// Upgrades legacy 9-step BeltRanks rows if needed and syncs SIMAA MinClassesRequired,
    /// MinMonthsRequired, and ColorHex values by Name or OrderIndex on startup.
    /// </summary>
    private static async Task ReconcileAndSyncBeltRanksAsync(AppDbContext dbContext, ILogger logger)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync();

        var hasPurple = await dbContext.BeltRanks.AnyAsync(b => b.Name == "Purple");
        var hasBlack2 = await dbContext.BeltRanks.AnyAsync(b => b.Name == "Black 2nd Dan");

        if (!hasPurple || !hasBlack2)
        {
            var existingBelts = await dbContext.BeltRanks
                .OrderByDescending(b => b.OrderIndex)
                .ToListAsync();

            foreach (var belt in existingBelts)
            {
                if (belt.Name == "Black")
                {
                    belt.Name = "Black 1st Dan";
                    belt.OrderIndex = 10;
                    await dbContext.SaveChangesAsync();
                }
                else if (belt.Name == "Brown I" && belt.OrderIndex == 8)
                {
                    belt.OrderIndex = 9;
                    await dbContext.SaveChangesAsync();
                }
                else if (belt.Name == "Brown II" && belt.OrderIndex == 7)
                {
                    belt.OrderIndex = 8;
                    await dbContext.SaveChangesAsync();
                }
                else if (belt.Name == "Brown III" && belt.OrderIndex == 6)
                {
                    belt.OrderIndex = 7;
                    await dbContext.SaveChangesAsync();
                }
            }
        }

        var currentBelts = await dbContext.BeltRanks.ToListAsync();
        var updatedCount = 0;

        foreach (var target in GetCanonicalBeltRanks())
        {
            var existing = currentBelts.FirstOrDefault(b => b.Name == target.Name)
                ?? currentBelts.FirstOrDefault(b => b.OrderIndex == target.OrderIndex);

            if (existing is null)
            {
                dbContext.BeltRanks.Add(target);
                updatedCount++;
            }
            else if (
                existing.MinClassesRequired != target.MinClassesRequired ||
                existing.MinMonthsRequired != target.MinMonthsRequired ||
                existing.ColorHex != target.ColorHex ||
                existing.Name != target.Name)
            {
                existing.Name = target.Name;
                existing.MinClassesRequired = target.MinClassesRequired;
                existing.MinMonthsRequired = target.MinMonthsRequired;
                existing.ColorHex = target.ColorHex;
                updatedCount++;
            }
        }

        if (updatedCount > 0)
        {
            await dbContext.SaveChangesAsync();
            logger.LogInformation("Synced {Count} SIMAA BeltRank requirement(s).", updatedCount);
        }

        await transaction.CommitAsync();
    }
}
