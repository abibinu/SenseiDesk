using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class TournamentEntryConfiguration : IEntityTypeConfiguration<TournamentEntry>
{
    public void Configure(EntityTypeBuilder<TournamentEntry> builder)
    {
        builder.ToTable("TournamentEntries");

        builder.HasKey(e => e.Id);

        builder.Property(e => e.CompetitorName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(e => e.ClubOrDojoName)
            .HasMaxLength(120)
            .IsRequired();

        builder.Property(e => e.WeightKg)
            .HasPrecision(5, 2);

        builder.Property(e => e.Gender)
            .HasMaxLength(20);

        builder.Property(e => e.BeltName)
            .HasMaxLength(60);

        builder.HasOne(e => e.Division)
            .WithMany(d => d.Entries)
            .HasForeignKey(e => e.DivisionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(e => e.Student)
            .WithMany()
            .HasForeignKey(e => e.StudentId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
