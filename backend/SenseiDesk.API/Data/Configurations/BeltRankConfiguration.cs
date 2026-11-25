using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class BeltRankConfiguration : IEntityTypeConfiguration<BeltRank>
{
    public void Configure(EntityTypeBuilder<BeltRank> builder)
    {
        builder.ToTable("BeltRanks");

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Id)
            .UseIdentityByDefaultColumn();

        builder.Property(r => r.Name)
            .HasMaxLength(50)
            .IsRequired();

        builder.HasIndex(r => r.Name)
            .IsUnique();

        builder.Property(r => r.OrderIndex)
            .IsRequired();

        builder.HasIndex(r => r.OrderIndex)
            .IsUnique();

        builder.Property(r => r.MinClassesRequired)
            .IsRequired();

        builder.Property(r => r.MinMonthsRequired)
            .IsRequired();

        builder.Property(r => r.ColorHex)
            .HasMaxLength(7)
            .IsRequired();
    }
}

