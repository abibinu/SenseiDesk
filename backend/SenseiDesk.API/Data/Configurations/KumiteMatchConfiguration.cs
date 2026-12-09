using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class KumiteMatchConfiguration : IEntityTypeConfiguration<KumiteMatch>
{
    public void Configure(EntityTypeBuilder<KumiteMatch> builder)
    {
        builder.ToTable("KumiteMatches");

        builder.HasKey(m => m.Id);

        builder.Property(m => m.AkaName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(m => m.AoName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(m => m.Status)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(m => m.WinnerSide)
            .HasMaxLength(20);

        builder.Property(m => m.UpdatedAt)
            .HasDefaultValueSql("NOW()");

        builder.HasOne(m => m.Division)
            .WithMany(d => d.KumiteMatches)
            .HasForeignKey(m => m.DivisionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(m => m.AkaEntry)
            .WithMany()
            .HasForeignKey(m => m.AkaEntryId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(m => m.AoEntry)
            .WithMany()
            .HasForeignKey(m => m.AoEntryId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
