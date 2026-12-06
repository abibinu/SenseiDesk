using Microsoft.EntityFrameworkCore;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data;

/// <summary>
/// Primary EF Core database context for SenseiDesk – Karate School &amp; Tournament System.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<BeltRank> BeltRanks => Set<BeltRank>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<AttendanceRecord> AttendanceRecords => Set<AttendanceRecord>();
    public DbSet<InstructorAssignment> InstructorAssignments => Set<InstructorAssignment>();
    public DbSet<BeltExam> BeltExams => Set<BeltExam>();
    public DbSet<BeltGradingResult> BeltGradingResults => Set<BeltGradingResult>();
    public DbSet<FeeRecord> FeeRecords => Set<FeeRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}

