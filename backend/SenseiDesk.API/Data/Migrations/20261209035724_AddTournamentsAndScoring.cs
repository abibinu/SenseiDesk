using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace SenseiDesk.API.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTournamentsAndScoring : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Tournaments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    TournamentDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Location = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Tournaments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Tournaments_Users_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "TournamentDivisions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TournamentId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    EventType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Gender = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    MinAge = table.Column<int>(type: "integer", nullable: true),
                    MaxAge = table.Column<int>(type: "integer", nullable: true),
                    MinWeightKg = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    MaxWeightKg = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    BeltCategory = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TournamentDivisions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TournamentDivisions_Tournaments_TournamentId",
                        column: x => x.TournamentId,
                        principalTable: "Tournaments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TournamentEntries",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DivisionId = table.Column<int>(type: "integer", nullable: false),
                    StudentId = table.Column<Guid>(type: "uuid", nullable: true),
                    CompetitorName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    ClubOrDojoName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Age = table.Column<int>(type: "integer", nullable: true),
                    WeightKg = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    Gender = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    BeltName = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    SeedNumber = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TournamentEntries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TournamentEntries_Students_StudentId",
                        column: x => x.StudentId,
                        principalTable: "Students",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_TournamentEntries_TournamentDivisions_DivisionId",
                        column: x => x.DivisionId,
                        principalTable: "TournamentDivisions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "KataPerformances",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DivisionId = table.Column<int>(type: "integer", nullable: false),
                    EntryId = table.Column<int>(type: "integer", nullable: false),
                    KataName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Judge1Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    Judge2Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    Judge3Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    Judge4Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    Judge5Score = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    DroppedHigh = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    DroppedLow = table.Column<decimal>(type: "numeric(3,1)", precision: 3, scale: 1, nullable: true),
                    FinalScore = table.Column<decimal>(type: "numeric(4,1)", precision: 4, scale: 1, nullable: true),
                    Rank = table.Column<int>(type: "integer", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KataPerformances", x => x.Id);
                    table.ForeignKey(
                        name: "FK_KataPerformances_TournamentDivisions_DivisionId",
                        column: x => x.DivisionId,
                        principalTable: "TournamentDivisions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_KataPerformances_TournamentEntries_EntryId",
                        column: x => x.EntryId,
                        principalTable: "TournamentEntries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "KumiteMatches",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DivisionId = table.Column<int>(type: "integer", nullable: true),
                    RoundNumber = table.Column<int>(type: "integer", nullable: false),
                    MatchNumber = table.Column<int>(type: "integer", nullable: false),
                    AkaEntryId = table.Column<int>(type: "integer", nullable: true),
                    AoEntryId = table.Column<int>(type: "integer", nullable: true),
                    AkaName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    AoName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    AkaScore = table.Column<int>(type: "integer", nullable: false),
                    AoScore = table.Column<int>(type: "integer", nullable: false),
                    AkaSenshu = table.Column<bool>(type: "boolean", nullable: false),
                    AoSenshu = table.Column<bool>(type: "boolean", nullable: false),
                    AkaPenalties = table.Column<int>(type: "integer", nullable: false),
                    AoPenalties = table.Column<int>(type: "integer", nullable: false),
                    DurationSeconds = table.Column<int>(type: "integer", nullable: false),
                    RemainingSeconds = table.Column<int>(type: "integer", nullable: false),
                    IsTimerRunning = table.Column<bool>(type: "boolean", nullable: false),
                    TimerStartedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    WinnerSide = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    MercyRuleTriggered = table.Column<bool>(type: "boolean", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KumiteMatches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_KumiteMatches_TournamentDivisions_DivisionId",
                        column: x => x.DivisionId,
                        principalTable: "TournamentDivisions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_KumiteMatches_TournamentEntries_AkaEntryId",
                        column: x => x.AkaEntryId,
                        principalTable: "TournamentEntries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_KumiteMatches_TournamentEntries_AoEntryId",
                        column: x => x.AoEntryId,
                        principalTable: "TournamentEntries",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_KataPerformances_DivisionId",
                table: "KataPerformances",
                column: "DivisionId");

            migrationBuilder.CreateIndex(
                name: "IX_KataPerformances_EntryId",
                table: "KataPerformances",
                column: "EntryId");

            migrationBuilder.CreateIndex(
                name: "IX_KumiteMatches_AkaEntryId",
                table: "KumiteMatches",
                column: "AkaEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_KumiteMatches_AoEntryId",
                table: "KumiteMatches",
                column: "AoEntryId");

            migrationBuilder.CreateIndex(
                name: "IX_KumiteMatches_DivisionId",
                table: "KumiteMatches",
                column: "DivisionId");

            migrationBuilder.CreateIndex(
                name: "IX_TournamentDivisions_TournamentId",
                table: "TournamentDivisions",
                column: "TournamentId");

            migrationBuilder.CreateIndex(
                name: "IX_TournamentEntries_DivisionId",
                table: "TournamentEntries",
                column: "DivisionId");

            migrationBuilder.CreateIndex(
                name: "IX_TournamentEntries_StudentId",
                table: "TournamentEntries",
                column: "StudentId");

            migrationBuilder.CreateIndex(
                name: "IX_Tournaments_CreatedByUserId",
                table: "Tournaments",
                column: "CreatedByUserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "KataPerformances");

            migrationBuilder.DropTable(
                name: "KumiteMatches");

            migrationBuilder.DropTable(
                name: "TournamentEntries");

            migrationBuilder.DropTable(
                name: "TournamentDivisions");

            migrationBuilder.DropTable(
                name: "Tournaments");
        }
    }
}
