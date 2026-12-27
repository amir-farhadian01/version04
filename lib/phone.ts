/**
 * One spelling for a phone number, so that "+1 (416) 555-0100" and "4165550100"
 * are the same person. Ten digits are read as a Canadian or US number.
 * Returns null when the text is not a phone number.
 */
export function normalizePhone(input: string): string | null {
  const text = input.trim();
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  if (text.startsWith('+')) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return digits;
}

/** The ways a number may have been saved before it had one spelling. */
export function phoneSpellings(input: string): string[] {
  const phone = normalizePhone(input);
  const spellings = [input.trim()];
  if (phone) {
    spellings.push(phone, phone.replace('+', ''));
    const local = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone);
    if (local) {
      const [, area, prefix, line] = local;
      for (const number of [
        `${area}${prefix}${line}`,
        `${area} ${prefix} ${line}`, `${area}-${prefix}-${line}`, `${area}.${prefix}.${line}`,
        `(${area}) ${prefix}-${line}`, `(${area}) ${prefix} ${line}`, `(${area})${prefix}-${line}`, `${area} ${prefix}-${line}`,
      ]) {
        spellings.push(number, ...['+1 ', '+1', '1 ', '1-', '+1-'].map((code) => code + number));
      }
    }
  }
  return [...new Set(spellings.filter(Boolean))];
}
