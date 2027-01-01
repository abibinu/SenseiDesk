using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace SenseiDesk.API.Documents;

/// <summary>
/// Renders an A4 Landscape SIMAA Certificate of Merit by overlaying student details
/// onto the official blank certificate template (Assets/Certificates/blank.jpg).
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
    private static readonly string TemplatePath = Path.Combine(
        AppContext.BaseDirectory,
        "Assets",
        "Certificates",
        "blank.jpg");

    public DocumentMetadata GetMetadata() => new()
    {
        Title = $"SIMAA Certificate of Merit - {certificateNumber}",
        Author = "SenseiDesk – Karate School & Tournament System"
    };

    public void Compose(IDocumentContainer container)
    {
        _ = dojoIdCode;
        _ = branchName;
        _ = promotedBeltColorHex;
        _ = examTitle;

        if (!File.Exists(TemplatePath))
        {
            throw new FileNotFoundException(
                $"Promotion certificate template image was not found at '{TemplatePath}'.",
                TemplatePath);
        }

        container.Page(page =>
        {
            page.Size(PageSizes.A4.Landscape());
            page.Margin(0);
            page.PageColor(Colors.White);

            page.Background().Image(TemplatePath).FitArea();

            page.Content()
                .PaddingTop(330)
                .PaddingLeft(180)
                .PaddingRight(135)
                .Column(col =>
                {
                    // Top metadata row: Certificate Number (left) & Date (right)
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Text(text =>
                        {
                            text.Span("Certificate Number: ")
                                .FontSize(10.5f)
                                .FontColor("#1F2937");
                            text.Span(certificateNumber)
                                .FontSize(11)
                                .Bold()
                                .FontColor("#0B0D10");
                        });

                        row.RelativeItem().AlignRight().Text(text =>
                        {
                            text.Span("Date: ")
                                .FontSize(10.5f)
                                .FontColor("#1F2937");
                            text.Span($"{examDate:dd-MM-yyyy}")
                                .FontSize(11)
                                .Bold()
                                .FontColor("#0B0D10");
                        });
                    });

                    // Body text matching the official SIMAA Certificate of Merit wording
                    col.Item().PaddingTop(12).Text(text =>
                    {
                        text.DefaultTextStyle(x => x.FontSize(11.5f).Italic().FontColor("#111827").LineHeight(1.45f));

                        text.Span("This is to certify that Mr./Ms. ");
                        text.Span($"  {studentName}  ")
                            .Bold()
                            .Underline()
                            .FontSize(12.5f)
                            .FontColor("#0B0D10");
                        text.Span(" has contributed to the development of Shito-Ryu Karate-Do. ");
                        text.Span("In recognition of his/her remarkable progress in the art spirit, we award him/her ");
                        text.Span($"  {promotedBeltName} Belt  ")
                            .Bold()
                            .Underline()
                            .FontSize(12.5f)
                            .FontColor("#0B0D10");
                        text.Span(" hoping his/her greater efforts hereafter.");
                    });
                });
        });
    }
}
