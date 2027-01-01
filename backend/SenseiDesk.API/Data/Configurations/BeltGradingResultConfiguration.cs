using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class BeltGradingResultConfiguration : IEntityTypeConfiguration<BeltGradingResult>
{
    public void Configure(EntityTypeBuilder<BeltGradingResult> builder)
    {
        builder.ToTable("BeltGradingResults");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.KihonScore).HasPrecision(5, 2);
        builder.Property(r => r.KataScore).HasPrecision(5, 2);
        builder.Property(r => r.KumiteScore).HasPrecision(5, 2);
        builder.Property(r => r.FitnessScore).HasPrecision(5, 2);

        builder.Property(r => r.OverrideReason)
            .HasMaxLength(300);

        builder.Property(r => r.PreviousBeltPromotionDate)
            .HasColumnType("date");

        builder.Property(r => r.CertificateNumber)
            .HasMaxLength(50);

        builder.HasIndex(r => r.CertificateNumber)
            .IsUnique();

        builder.HasIndex(r => new { r.BeltExamId, r.StudentId })
            .IsUnique();

        builder.Property(r => r.GradedAt)
            .HasDefaultValueSql("NOW()");

        builder.HasOne(r => r.BeltExam)
            .WithMany()
            .HasForeignKey(r => r.BeltExamId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(r => r.Student)
            .WithMany()
            .HasForeignKey(r => r.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.FromBeltRank)
            .WithMany()
            .HasForeignKey(r => r.FromBeltRankId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.TargetBeltRank)
            .WithMany()
            .HasForeignKey(r => r.TargetBeltRankId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.GradedByUser)
            .WithMany()
            .HasForeignKey(r => r.GradedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
