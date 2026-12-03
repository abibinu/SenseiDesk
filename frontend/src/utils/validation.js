const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{9,19}$/;

export function isValidPhoneNumber(value) {
  if (!value) return false;
  const trimmed = value.trim();
  if (!PHONE_PATTERN.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}
