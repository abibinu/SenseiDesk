using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class BranchConfiguration : IEntityTypeConfiguration<Branch>
{
    public void Configure(EntityTypeBuilder<Branch> builder)
    {
        builder.ToTable("Branches");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.Name)
            .HasMaxLength(100)
            .IsRequired();

        builder.HasIndex(b => b.Name)
            .IsUnique();

        builder.Property(b => b.Address)
            .IsRequired();

        builder.Property(b => b.ContactPhone)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(b => b.DefaultMonthlyFee)
            .HasPrecision(10, 2)
            .HasDefaultValue(600.00m);

        builder.Property(b => b.IsActive)
            .HasDefaultValue(true);
    }
}

