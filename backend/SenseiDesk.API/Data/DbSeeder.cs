using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data;

/// <summary>
/// Seeds foundational lookup data (9-step BeltRank progression) and the default Chief Instructor account.
/// </summary>
public static class DbSeeder
{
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
                var defaultBelts = new List<BeltRank>
                {
                    new() { Name = "White", OrderIndex = 1, MinClassesRequired = 0, MinMonthsRequired = 0, ColorHex = "#F8FAFC" },
                    new() { Name = "Yellow", OrderIndex = 2, MinClassesRequired = 24, MinMonthsRequired = 3, ColorHex = "#FACC15" },
                    new() { Name = "Orange", OrderIndex = 3, MinClassesRequired = 24, MinMonthsRequired = 3, ColorHex = "#F97316" },
                    new() { Name = "Green", OrderIndex = 4, MinClassesRequired = 36, MinMonthsRequired = 4, ColorHex = "#16A34A" },
                    new() { Name = "Blue", OrderIndex = 5, MinClassesRequired = 48, MinMonthsRequired = 6, ColorHex = "#2563EB" },
                    new() { Name = "Brown III", OrderIndex = 6, MinClassesRequired = 48, MinMonthsRequired = 6, ColorHex = "#92400E" },
                    new() { Name = "Brown II", OrderIndex = 7, MinClassesRequired = 60, MinMonthsRequired = 6, ColorHex = "#78350F" },
                    new() { Name = "Brown I", OrderIndex = 8, MinClassesRequired = 60, MinMonthsRequired = 9, ColorHex = "#451A03" },
                    new() { Name = "Black", OrderIndex = 9, MinClassesRequired = 96, MinMonthsRequired = 12, ColorHex = "#0F172A" }
                };

                dbContext.BeltRanks.AddRange(defaultBelts);
                await dbContext.SaveChangesAsync();
                logger.LogInformation("Seeded 9 default belt ranks (White to Black).");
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
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipping database seeding (ensure migrations have been applied).");
        }
    }
}

