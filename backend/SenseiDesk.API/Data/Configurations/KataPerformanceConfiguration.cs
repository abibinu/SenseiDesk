using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class KataPerformanceConfiguration : IEntityTypeConfiguration<KataPerformance>
{
    public void Configure(EntityTypeBuilder<KataPerformance> builder)
    {
        builder.ToTable("KataPerformances");

        builder.HasKey(k => k.Id);

        builder.Property(k => k.KataName)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(k => k.Judge1Score).HasPrecision(3, 1);
        builder.Property(k => k.Judge2Score).HasPrecision(3, 1);
        builder.Property(k => k.Judge3Score).HasPrecision(3, 1);
        builder.Property(k => k.Judge4Score).HasPrecision(3, 1);
        builder.Property(k => k.Judge5Score).HasPrecision(3, 1);
        builder.Property(k => k.DroppedHigh).HasPrecision(3, 1);
        builder.Property(k => k.DroppedLow).HasPrecision(3, 1);
        builder.Property(k => k.FinalScore).HasPrecision(4, 1);

        builder.Property(k => k.Status)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(k => k.UpdatedAt)
            .HasDefaultValueSql("NOW()");

        // Optimistic concurrency token using PostgreSQL system column xmin.
        builder.Property<uint>("xmin")
            .IsRowVersion();

        builder.HasOne(k => k.Division)
            .WithMany(d => d.KataPerformances)
            .HasForeignKey(k => k.DivisionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(k => k.Entry)
            .WithMany()
            .HasForeignKey(k => k.EntryId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
