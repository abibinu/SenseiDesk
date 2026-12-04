using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class BeltExamConfiguration : IEntityTypeConfiguration<BeltExam>
{
    public void Configure(EntityTypeBuilder<BeltExam> builder)
    {
        builder.ToTable("BeltExams");

        builder.HasKey(e => e.Id);

        builder.Property(e => e.Title)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(e => e.ExamDate)
            .HasColumnType("date")
            .IsRequired();

        builder.Property(e => e.ExaminerName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(e => e.Status)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(e => e.CreatedAt)
            .HasDefaultValueSql("NOW()");

        builder.HasOne(e => e.Branch)
            .WithMany()
            .HasForeignKey(e => e.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(e => e.CreatedByUser)
            .WithMany()
            .HasForeignKey(e => e.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
