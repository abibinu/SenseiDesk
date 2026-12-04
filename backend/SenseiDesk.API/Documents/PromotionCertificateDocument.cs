using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace SenseiDesk.API.Documents;

/// <summary>
/// Renders an A4 Landscape SIMAA Belt Promotion Certificate using QuestPDF.
/// </summary>
public sealed class PromotionCertificateDocument(
    string studentName,
    string dojoIdCode,
    string branchName,
    string promotedBeltName,
    string promotedBeltColorHex,
    string examTitle,
    DateOnly examDate,
    string certificateNumber) : IDocument
{
    public DocumentMetadata GetMetadata() => new()
    {
        Title = $"Belt Promotion Certificate - {certificateNumber}",
        Author = "SenseiDesk – Karate School & Tournament System"
    };

    public void Compose(IDocumentContainer container)
    {
        container.Page(page =>
        {
            page.Size(PageSizes.A4.Landscape());
            page.Margin(24);
            page.PageColor(Colors.White);
            page.DefaultTextStyle(x => x.FontSize(11).FontColor("#0B0D10"));

            page.Content()
                .Border(3)
                .BorderColor("#D4A853")
                .Padding(8)
                .Border(1)
                .BorderColor("#272F3B")
                .Padding(24)
                .Column(col =>
                {
                    // Header: Association & Registration
                    col.Item().AlignCenter().Text("SHAO-LIN INTERNATIONAL MARTIAL ARTS ASSOCIATION (SIMAA)")
                        .FontSize(18)
                        .Bold()
                        .FontColor("#0B0D10")
                        .LetterSpacing(0.04f);

                    col.Item().PaddingTop(3).AlignCenter().Text("Reg. No. ER 466/93")
                        .FontSize(10)
                        .SemiBold()
                        .FontColor("#D93829");

                    col.Item().PaddingTop(14).AlignCenter().Text("CERTIFICATE OF BELT PROMOTION")
                        .FontSize(22)
                        .Bold()
                        .FontColor("#D4A853")
                        .LetterSpacing(0.08f);

                    col.Item().PaddingTop(12).AlignCenter().Text("This is to certify that")
                        .FontSize(12)
                        .FontColor("#4B5563");

                    // Student Name & Dojo ID
                    col.Item().PaddingTop(10).AlignCenter().Text(studentName.ToUpperInvariant())
                        .FontSize(26)
                        .Bold()
                        .FontColor("#0B0D10");

                    col.Item().PaddingTop(4).AlignCenter().Text($"Dojo ID: {dojoIdCode}   |   Branch: {branchName}")
                        .FontSize(10)
                        .FontColor("#4B5563");

                    col.Item().PaddingTop(14).AlignCenter().Text(
                        $"having successfully completed the prescribed examination ({examTitle}) and demonstrated proficiency in Kihon, Kata, Kumite, and Conditioning, is hereby promoted to the rank of")
                        .FontSize(11)
                        .FontColor("#1F2937");

                    // Promoted Belt Rank Pill
                    col.Item().PaddingTop(14).AlignCenter().Row(row =>
                    {
                        row.AutoItem()
                            .Border(1.5f)
                            .BorderColor("#D4A853")
                            .Background("#0B0D10")
                            .PaddingVertical(8)
                            .PaddingHorizontal(22)
                            .Row(inner =>
                            {
                                inner.AutoItem()
                                    .Width(16)
                                    .Height(16)
                                    .Background(promotedBeltColorHex);

                                inner.AutoItem()
                                    .PaddingLeft(10)
                                    .Text(promotedBeltName.ToUpperInvariant())
                                    .FontSize(16)
                                    .Bold()
                                    .FontColor("#D4A853");
                            });
                    });

                    col.Item().ExtendVertical();

                    // Footer Row: Certificate Metadata + Hanshi Signature Block
                    col.Item().PaddingTop(16).Row(row =>
                    {
                        row.RelativeItem().Column(left =>
                        {
                            left.Item().Text($"Exam Date: {examDate:dd MMM yyyy}")
                                .FontSize(10)
                                .SemiBold();
                            left.Item().PaddingTop(3).Text($"Certificate No: {certificateNumber}")
                                .FontSize(10)
                                .Bold()
                                .FontColor("#D93829");
                            left.Item().PaddingTop(6).Text("SenseiDesk – Karate School & Tournament System")
                                .FontSize(8)
                                .FontColor("#6B7280");
                        });

                        row.RelativeItem().AlignRight().Column(right =>
                        {
                            right.Item().Width(220).PaddingTop(22).BorderTop(1).BorderColor("#0B0D10");
                            right.Item().PaddingTop(4).AlignCenter().Text("Hanshi Shaju Paul")
                                .FontSize(12)
                                .Bold()
                                .FontColor("#0B0D10");
                            right.Item().AlignCenter().Text("Chief Instructor & Technical Director")
                                .FontSize(9)
                                .FontColor("#4B5563");
                        });
                    });
                });
        });
    }
}
