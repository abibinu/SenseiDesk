using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SenseiDesk.API.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBeltGrading : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "LastBeltPromotionDate",
                table: "Students",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "BeltExams",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    ExamDate = table.Column<DateOnly>(type: "date", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    ExaminerName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BeltExams", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BeltExams_Branches_BranchId",
                        column: x => x.BranchId,
                        principalTable: "Branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_BeltExams_Users_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "BeltGradingResults",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BeltExamId = table.Column<Guid>(type: "uuid", nullable: false),
                    StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                    FromBeltRankId = table.Column<int>(type: "integer", nullable: false),
                    TargetBeltRankId = table.Column<int>(type: "integer", nullable: false),
                    KihonScore = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    KataScore = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    KumiteScore = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    FitnessScore = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    Passed = table.Column<bool>(type: "boolean", nullable: false),
                    Remarks = table.Column<string>(type: "text", nullable: true),
                    CertificateNumber = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    GradedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    GradedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BeltGradingResults", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BeltGradingResults_BeltExams_BeltExamId",
                        column: x => x.BeltExamId,
                        principalTable: "BeltExams",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_BeltGradingResults_BeltRanks_FromBeltRankId",
                        column: x => x.FromBeltRankId,
                        principalTable: "BeltRanks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_BeltGradingResults_BeltRanks_TargetBeltRankId",
                        column: x => x.TargetBeltRankId,
                        principalTable: "BeltRanks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_BeltGradingResults_Students_StudentId",
                        column: x => x.StudentId,
                        principalTable: "Students",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_BeltGradingResults_Users_GradedByUserId",
                        column: x => x.GradedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BeltExams_BranchId",
                table: "BeltExams",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_BeltExams_CreatedByUserId",
                table: "BeltExams",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_BeltExamId_StudentId",
                table: "BeltGradingResults",
                columns: new[] { "BeltExamId", "StudentId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_CertificateNumber",
                table: "BeltGradingResults",
                column: "CertificateNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_FromBeltRankId",
                table: "BeltGradingResults",
                column: "FromBeltRankId");

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_GradedByUserId",
                table: "BeltGradingResults",
                column: "GradedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_StudentId",
                table: "BeltGradingResults",
                column: "StudentId");

            migrationBuilder.CreateIndex(
                name: "IX_BeltGradingResults_TargetBeltRankId",
                table: "BeltGradingResults",
                column: "TargetBeltRankId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BeltGradingResults");

            migrationBuilder.DropTable(
                name: "BeltExams");

            migrationBuilder.DropColumn(
                name: "LastBeltPromotionDate",
                table: "Students");
        }
    }
}
