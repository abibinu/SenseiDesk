using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class InstructorAssignmentConfiguration : IEntityTypeConfiguration<InstructorAssignment>
{
    public void Configure(EntityTypeBuilder<InstructorAssignment> builder)
    {
        builder.ToTable("InstructorAssignments");

        builder.HasKey(a => a.Id);

        builder.HasIndex(a => new { a.UserId, a.BranchId })
            .IsUnique();

        builder.HasOne(a => a.User)
            .WithMany(u => u.InstructorAssignments)
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(a => a.Branch)
            .WithMany()
            .HasForeignKey(a => a.BranchId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
