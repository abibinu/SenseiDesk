using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class StudentConfiguration : IEntityTypeConfiguration<Student>
{
    public void Configure(EntityTypeBuilder<Student> builder)
    {
        builder.ToTable("Students");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.DojoIdCode)
            .HasMaxLength(30)
            .IsRequired();

        builder.HasIndex(s => s.DojoIdCode)
            .IsUnique();

        builder.Property(s => s.FullName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(s => s.DateOfBirth)
            .HasColumnType("date")
            .IsRequired();

        builder.Property(s => s.Gender)
            .HasMaxLength(15)
            .IsRequired();

        builder.Property(s => s.WeightKg)
            .HasPrecision(5, 2)
            .IsRequired();

        builder.Property(s => s.ParentPhone)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(s => s.EmergencyContact)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(s => s.IsActive)
            .HasDefaultValue(true);

        builder.Property(s => s.JoinedDate)
            .HasColumnType("date")
            .IsRequired();

        builder.Property(s => s.LastBeltPromotionDate)
            .HasColumnType("date");

        builder.HasOne(s => s.Branch)
            .WithMany()
            .HasForeignKey(s => s.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.CurrentBeltRank)
            .WithMany()
            .HasForeignKey(s => s.CurrentBeltRankId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
