using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class FeeRecordConfiguration : IEntityTypeConfiguration<FeeRecord>
{
    public void Configure(EntityTypeBuilder<FeeRecord> builder)
    {
        builder.ToTable("FeeRecords");

        builder.HasKey(f => f.Id);

        builder.Property(f => f.FeeType)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(f => f.BillingMonth)
            .HasMaxLength(7);

        builder.Property(f => f.Amount)
            .HasPrecision(10, 2)
            .IsRequired();

        builder.Property(f => f.DueDate)
            .HasColumnType("date")
            .IsRequired();

        builder.Property(f => f.Status)
            .HasMaxLength(15)
            .IsRequired();

        builder.Property(f => f.PaymentMethod)
            .HasMaxLength(20);

        builder.Property(f => f.ReceiptNumber)
            .HasMaxLength(50);

        builder.HasIndex(f => f.ReceiptNumber)
            .IsUnique();

        // Prevent duplicate monthly tuition records for the same student and billing month.
        builder.HasIndex(f => new { f.StudentId, f.BillingMonth })
            .IsUnique()
            .HasFilter("\"FeeType\" = 'Monthly'");

        builder.Property(f => f.CreatedAt)
            .HasDefaultValueSql("NOW()");

        // Optimistic concurrency token using PostgreSQL system column xmin.
        builder.Property<uint>("xmin")
            .IsRowVersion();

        builder.HasOne(f => f.Student)
            .WithMany()
            .HasForeignKey(f => f.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(f => f.Branch)
            .WithMany()
            .HasForeignKey(f => f.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(f => f.RecordedByUser)
            .WithMany()
            .HasForeignKey(f => f.RecordedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
