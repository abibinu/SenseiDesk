using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class NotificationLogConfiguration : IEntityTypeConfiguration<NotificationLog>
{
    public void Configure(EntityTypeBuilder<NotificationLog> builder)
    {
        builder.ToTable("NotificationLogs");

        builder.HasKey(n => n.Id);

        builder.Property(n => n.Channel)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(n => n.Category)
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(n => n.RecipientPhone)
            .HasMaxLength(200)
            .IsRequired();

        builder.Property(n => n.MessagePreview)
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(n => n.Status)
            .HasMaxLength(20)
            .HasDefaultValue("Sent")
            .IsRequired();

        builder.Property(n => n.SentAt)
            .HasDefaultValueSql("NOW()");

        builder.HasIndex(n => new { n.BranchId, n.SentAt });
        builder.HasIndex(n => new { n.StudentId, n.SentAt });

        builder.HasOne(n => n.Student)
            .WithMany()
            .HasForeignKey(n => n.StudentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(n => n.Branch)
            .WithMany()
            .HasForeignKey(n => n.BranchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(n => n.SentByUser)
            .WithMany()
            .HasForeignKey(n => n.SentByUserId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
