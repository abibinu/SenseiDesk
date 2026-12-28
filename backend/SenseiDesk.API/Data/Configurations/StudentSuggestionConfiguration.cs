using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class StudentSuggestionConfiguration : IEntityTypeConfiguration<StudentSuggestion>
{
    public void Configure(EntityTypeBuilder<StudentSuggestion> builder)
    {
        builder.ToTable("StudentSuggestions");

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Category)
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(s => s.Subject)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(s => s.Message)
            .HasMaxLength(1500)
            .IsRequired();

        builder.Property(s => s.Status)
            .HasMaxLength(20)
            .HasDefaultValue(SuggestionStatuses.Open)
            .IsRequired();

        builder.Property(s => s.InstructorReply)
            .HasMaxLength(1500)
            .IsRequired(false);

        builder.Property(s => s.CreatedAt)
            .HasDefaultValueSql("NOW()");

        builder.HasIndex(s => new { s.BranchId, s.Status, s.CreatedAt });
        builder.HasIndex(s => new { s.StudentId, s.CreatedAt });

        builder.HasOne(s => s.Student)
            .WithMany()
            .HasForeignKey(s => s.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(s => s.Branch)
            .WithMany()
            .HasForeignKey(s => s.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.RepliedByUser)
            .WithMany()
            .HasForeignKey(s => s.RepliedByUserId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
