/** Characters per line on 58 mm paper. */
export const RECEIPT_COLUMNS = 32;

/** No-break spaces (fr-FR groups thousands with U+202F) may not print one column wide. */
const NO_BREAK_SPACES = /[  ]/g;

/** Digits after the decimal point for a currency: RWF 0, USD 2; 2 for a code Intl does not know. */
function currencyFractionDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

export function formatReceiptMoney(amount: number, currency: string, locale: string): string {
  const digits = currencyFractionDigits(currency);
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .format(amount)
    .replace(NO_BREAK_SPACES, ' ');
  return `${formatted} ${currency}`;
}

/** `dd/MM/yyyy HH:mm` in every locale, so English receipts are not read month-first. */
export function formatReceiptDateTime(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts['day']}/${parts['month']}/${parts['year']} ${parts['hour']}:${parts['minute']}`;
}

/** Word-wraps text to the paper width; a word wider than the paper is split. */
export function receiptWrap(text: string, columns = RECEIPT_COLUMNS): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    let rest = word;
    while (rest.length > columns) {
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(rest.slice(0, columns));
      rest = rest.slice(columns);
    }
    if (!rest) {
      continue;
    }
    if (!line) {
      line = rest;
    } else if (line.length + 1 + rest.length <= columns) {
      line += ` ${rest}`;
    } else {
      lines.push(line);
      line = rest;
    }
  }
  if (line) {
    lines.push(line);
  }
  return lines;
}

/**
 * Label on the left, amount on the right. When both don't fit on one line the label keeps its full
 * text and the amount goes on the next line, right-aligned.
 */
export function receiptPadLine(left: string, right: string, columns = RECEIPT_COLUMNS): string[] {
  if (left.length + 1 + right.length <= columns) {
    return [left + ' '.repeat(columns - left.length - right.length) + right];
  }
  return [...receiptWrap(left, columns), right.padStart(columns)];
}

export function receiptCenter(text: string, columns = RECEIPT_COLUMNS): string[] {
  return receiptWrap(text, columns).map((line) => ' '.repeat(Math.floor((columns - line.length) / 2)) + line);
}

export function receiptSeparator(char = '-', columns = RECEIPT_COLUMNS): string {
  return char.repeat(columns);
}
