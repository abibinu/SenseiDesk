using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SenseiDesk.API.Data.Migrations
{
    /// <inheritdoc />
    public partial class Slice3GradingFeesHardening : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                table: "FeeRecords",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<string>(
                name: "OverrideReason",
                table: "BeltGradingResults",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "PreviousBeltPromotionDate",
                table: "BeltGradingResults",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "NumberCounters",
                columns: table => new
                {
                    Key = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    NextValue = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NumberCounters", x => x.Key);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "NumberCounters");

            migrationBuilder.DropColumn(
                name: "xmin",
                table: "FeeRecords");

            migrationBuilder.DropColumn(
                name: "OverrideReason",
                table: "BeltGradingResults");

            migrationBuilder.DropColumn(
                name: "PreviousBeltPromotionDate",
                table: "BeltGradingResults");
        }
    }
}
