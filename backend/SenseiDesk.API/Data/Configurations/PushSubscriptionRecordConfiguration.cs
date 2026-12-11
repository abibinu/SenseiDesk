using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class PushSubscriptionRecordConfiguration : IEntityTypeConfiguration<PushSubscriptionRecord>
{
    public void Configure(EntityTypeBuilder<PushSubscriptionRecord> builder)
    {
        builder.ToTable("PushSubscriptions");

        builder.HasKey(p => p.Id);

        builder.Property(p => p.Endpoint)
            .HasMaxLength(1024)
            .IsRequired();

        builder.Property(p => p.P256dh)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(p => p.Auth)
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(p => p.CreatedAt)
            .HasDefaultValueSql("NOW()");

        builder.HasIndex(p => p.Endpoint).IsUnique();
        builder.HasIndex(p => p.UserId);

        builder.HasOne(p => p.User)
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(p => p.Student)
            .WithMany()
            .HasForeignKey(p => p.StudentId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
