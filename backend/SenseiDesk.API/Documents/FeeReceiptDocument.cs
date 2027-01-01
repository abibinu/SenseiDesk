using System.Globalization;
using Microsoft.Extensions.Logging;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SenseiDesk.API.Data.Entities;
using SenseiDesk.API.Utilities;

namespace SenseiDesk.API.Documents;

/// <summary>
/// Renders the official SIMAA single-page A5 landscape Fee Receipt (PDF and 300 DPI PNG) using QuestPDF.
/// </summary>
public sealed class FeeReceiptDocument(
    string receiptNumber,
    DateTime paidAtUtc,
    string studentName,
    string branchName,
    string feeType,
    string? billingMonth,
    decimal amount,
    string? remarks,
    string recordedByName,
    ILogger? logger = null) : IDocument
{
    private static readonly string LogoPath = Path.Combine(
        AppContext.BaseDirectory,
        "Assets",
        "simaa_logo.jpg");

    private static readonly string DottedBaselineText = new('.', 400);

    public DocumentMetadata GetMetadata() => new()
    {
        Title = $"SIMAA Receipt - {receiptNumber}",
        Author = "SenseiDesk – Karate School & Tournament System"
    };

    public void Compose(IDocumentContainer container)
    {
        var paidDateIst = IstClock.ToIst(paidAtUtc);
        var amountInWords = NumberToWordsConverter.ToIndianRupeesWords(amount);
        var amountDisplay = amount % 1 == 0 ? $"{amount:0}/-" : $"{amount:0.00}/-";
        var towardsLabel = FormatTowardsLabel(feeType, remarks);
        var monthLabel = FormatMonthLabel(billingMonth, remarks, paidDateIst);

        container.Page(page =>
        {
            page.Size(PageSizes.A5.Landscape());
            page.Margin(10);
            page.PageColor(Colors.White);
            page.DefaultTextStyle(x => x.FontSize(10.5f).FontColor("#111827"));

            page.Content()
                .Border(1.5f)
                .BorderColor("#111827")
                .Padding(14)
                .Column(col =>
                {
                    // Header: Left logo + full-width centered SIMAA title block
                    col.Item().Row(row =>
                    {
                        if (File.Exists(LogoPath))
                        {
                            row.AutoItem().PaddingRight(10).AlignMiddle()
                                .Width(58)
                                .Height(58)
                                .Image(LogoPath)
                                .FitArea();
                        }
                        else
                        {
                            logger?.LogWarning("Receipt logo asset not found at '{LogoPath}'. Rendering receipt without logo.", LogoPath);
                        }

                        row.RelativeItem().AlignMiddle().Column(hdr =>
                        {
                            hdr.Item().AlignCenter().Text("SHAO-LIN INTERNATIONAL MARTIAL ARTS ASSOCIATION")
                                .FontSize(12.5f)
                                .Bold()
                                .FontColor("#0B0D10");

                            hdr.Item().PaddingTop(1).AlignCenter().Text("SHITO RYU KARATE-DO INDIA™")
                                .FontSize(11)
                                .Bold()
                                .FontColor("#111827");

                            hdr.Item().PaddingTop(2).AlignCenter().Text("Ernakulam Dist., Kerala - India. Reg. No. ER. 466/93")
                                .FontSize(8.5f)
                                .SemiBold()
                                .FontColor("#1F2937");

                            hdr.Item().PaddingTop(1).AlignCenter().Text("Affiliated to: Karate India Organisation (KIO) · All India Shitoryu Karate-Do Union (AISKU)")
                                .FontSize(7.5f)
                                .FontColor("#374151");
                        });
                    });

                    // Solid horizontal divider line
                    col.Item().PaddingTop(6).LineHorizontal(1).LineColor("#111827");

                    // Receipt Meta Row: No. (crimson) on left, Date (dd/MM/yyyy) on right
                    col.Item().PaddingTop(8).Row(row =>
                    {
                        row.RelativeItem().AlignMiddle().Text(text =>
                        {
                            text.Span("No. ")
                                .FontSize(12)
                                .FontColor("#111827");
                            text.Span(receiptNumber)
                                .FontSize(13)
                                .Bold()
                                .FontColor("#B91C1C");
                        });

                        row.AutoItem().AlignMiddle().Row(dateRow =>
                        {
                            dateRow.AutoItem().PaddingRight(6).PaddingBottom(5).AlignBottom().Text("Date:")
                                .FontSize(11)
                                .FontColor("#111827");

                            dateRow.AutoItem().Width(90).Column(dCol =>
                            {
                                dCol.Item().AlignCenter().Text($"{paidDateIst:dd/MM/yyyy}")
                                    .FontSize(10.5f)
                                    .Bold()
                                    .FontColor("#0B0D10");
                                dCol.Item().Text(DottedBaselineText)
                                    .FontSize(6.5f)
                                    .FontColor("#6B7280")
                                    .ClampLines(1, "");
                            });
                        });
                    });

                    // Dotted-line body rows (labels aligned with values, full-width dotted baselines)
                    col.Item().PaddingTop(10).Column(body =>
                    {
                        body.Spacing(9);

                        AddDottedRow(body, "Received from", studentName);
                        AddDottedRow(body, "the sum of Rs.", amountDisplay);
                        AddDottedRow(body, "(Rupees", $"{amountInWords})");
                        AddDottedRow(body, "towards", towardsLabel);
                        AddDottedRow(body, "for the month of", monthLabel);
                    });

                    // Footer: Branch on bottom-left, RecordedByUser above Accts. officer on bottom-right
                    col.Item().PaddingTop(18).Row(row =>
                    {
                        row.RelativeItem().AlignBottom().Text($"Branch: {branchName}")
                            .FontSize(10.5f)
                            .Bold()
                            .FontColor("#0B0D10");

                        row.AutoItem().AlignBottom().Column(right =>
                        {
                            right.Item().AlignCenter().Text(recordedByName)
                                .FontSize(10.5f)
                                .Bold()
                                .FontColor("#0B0D10");
                            right.Item().PaddingTop(1).AlignCenter().Text("Accts. officer / Dojo-in charge")
                                .FontSize(9.5f)
                                .Bold()
                                .FontColor("#111827");
                        });
                    });
                });
        });
    }

    private static void AddDottedRow(ColumnDescriptor body, string label, string value)
    {
        body.Item().Row(row =>
        {
            row.AutoItem().PaddingRight(8).PaddingBottom(5).AlignBottom().Text(label)
                .Italic()
                .FontSize(11)
                .FontColor("#111827");

            row.RelativeItem().AlignBottom().Column(valCol =>
            {
                valCol.Item().AlignCenter().Text(value)
                    .FontSize(11)
                    .Bold()
                    .FontColor("#0B0D10");
                valCol.Item().Text(DottedBaselineText)
                    .FontSize(6.5f)
                    .FontColor("#6B7280")
                    .ClampLines(1, "");
            });
        });
    }

    private static string FormatTowardsLabel(string feeType, string? remarks) => feeType switch
    {
        FeeTypes.Monthly => "Monthly Subscription",
        FeeTypes.Admission => "Admission Fee",
        FeeTypes.BeltExam => "Belt Grading Exam",
        FeeTypes.Tournament => "Tournament Fee",
        FeeTypes.Other => string.IsNullOrWhiteSpace(remarks) ? "Other Fee" : remarks.Trim(),
        _ => feeType
    };

    private static string FormatMonthLabel(string? billingMonth, string? remarks, DateTime paidDateLocal)
    {
        if (!string.IsNullOrWhiteSpace(billingMonth) &&
            DateOnly.TryParseExact($"{billingMonth}-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
        {
            return parsed.ToString("MMM yyyy", CultureInfo.InvariantCulture);
        }

        if (!string.IsNullOrWhiteSpace(remarks))
        {
            return remarks.Trim();
        }

        return paidDateLocal.ToString("MMM yyyy", CultureInfo.InvariantCulture);
    }
}
