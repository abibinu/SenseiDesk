using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class NumberCounterConfiguration : IEntityTypeConfiguration<NumberCounter>
{
    public void Configure(EntityTypeBuilder<NumberCounter> builder)
    {
        builder.ToTable("NumberCounters");

        builder.HasKey(c => c.Key);

        builder.Property(c => c.Key)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(c => c.NextValue)
            .IsRequired();
    }
}
