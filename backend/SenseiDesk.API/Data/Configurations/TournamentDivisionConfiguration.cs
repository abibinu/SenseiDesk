using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SenseiDesk.API.Data.Entities;

namespace SenseiDesk.API.Data.Configurations;

public class TournamentDivisionConfiguration : IEntityTypeConfiguration<TournamentDivision>
{
    public void Configure(EntityTypeBuilder<TournamentDivision> builder)
    {
        builder.ToTable("TournamentDivisions");

        builder.HasKey(d => d.Id);

        builder.Property(d => d.Name)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(d => d.EventType)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(d => d.Gender)
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(d => d.MinWeightKg)
            .HasPrecision(5, 2);

        builder.Property(d => d.MaxWeightKg)
            .HasPrecision(5, 2);

        builder.Property(d => d.BeltCategory)
            .HasMaxLength(60);

        builder.HasOne(d => d.Tournament)
            .WithMany(t => t.Divisions)
            .HasForeignKey(d => d.TournamentId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
