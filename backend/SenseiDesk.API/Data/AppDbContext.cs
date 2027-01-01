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
    public DbSet<Tournament> Tournaments => Set<Tournament>();
    public DbSet<TournamentDivision> TournamentDivisions => Set<TournamentDivision>();
    public DbSet<TournamentEntry> TournamentEntries => Set<TournamentEntry>();
    public DbSet<KataPerformance> KataPerformances => Set<KataPerformance>();
    public DbSet<KumiteMatch> KumiteMatches => Set<KumiteMatch>();
    public DbSet<Notice> Notices => Set<Notice>();
    public DbSet<NotificationLog> NotificationLogs => Set<NotificationLog>();
    public DbSet<PushSubscriptionRecord> PushSubscriptions => Set<PushSubscriptionRecord>();
    public DbSet<StudentSuggestion> StudentSuggestions => Set<StudentSuggestion>();
    public DbSet<NumberCounter> NumberCounters => Set<NumberCounter>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}

