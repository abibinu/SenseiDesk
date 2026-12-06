namespace SenseiDesk.API.Utilities;

/// <summary>
/// Converts numeric rupee amounts into Indian English words (e.g., 600 -> "Six Hundred only").
/// </summary>
public static class NumberToWordsConverter
{
    private static readonly string[] Units =
    [
        "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen"
    ];

    private static readonly string[] Tens =
    [
        "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
    ];

    public static string ToIndianRupeesWords(decimal amount)
    {
        if (amount < 0)
        {
            return $"Minus {ToIndianRupeesWords(Math.Abs(amount))}";
        }

        var rupees = (long)Math.Truncate(amount);
        var paise = (int)Math.Round((amount - rupees) * 100m, MidpointRounding.AwayFromZero);

        if (paise == 100)
        {
            rupees += 1;
            paise = 0;
        }

        var words = rupees == 0 ? "Zero" : ConvertWholeNumber(rupees);

        if (paise > 0)
        {
            return $"{words} and {ConvertWholeNumber(paise)} Paise only";
        }

        return $"{words} only";
    }

    private static string ConvertWholeNumber(long number)
    {
        if (number == 0)
        {
            return string.Empty;
        }

        var parts = new List<string>();

        if (number >= 10_000_000)
        {
            parts.Add($"{ConvertWholeNumber(number / 10_000_000)} Crore");
            number %= 10_000_000;
        }

        if (number >= 100_000)
        {
            parts.Add($"{ConvertWholeNumber(number / 100_000)} Lakh");
            number %= 100_000;
        }

        if (number >= 1_000)
        {
            parts.Add($"{ConvertWholeNumber(number / 1_000)} Thousand");
            number %= 1_000;
        }

        if (number >= 100)
        {
            parts.Add($"{Units[number / 100]} Hundred");
            number %= 100;
        }

        if (number > 0)
        {
            if (number < 20)
            {
                parts.Add(Units[number]);
            }
            else
            {
                var tenPart = Tens[number / 10];
                var unitPart = number % 10 > 0 ? $" {Units[number % 10]}" : string.Empty;
                parts.Add($"{tenPart}{unitPart}");
            }
        }

        return string.Join(" ", parts);
    }
}
