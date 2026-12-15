/** Convert the PO's validity text into its exact end date (YYYY-MM-DD). */
export function customerPoValidUntil(poDate: string, validity: string): string | null {
  // Prefer an explicit expiry date even if the PO issue date could not be read.
  const explicitDate = findDate(validity);
  if (explicitDate) return explicitDate.iso;

  const baseDate = parseDate(poDate);
  if (!baseDate) return null;

  const duration = validity.match(/\b(\d{1,4})\s*(days?|months?|years?)\b/i);
  if (!duration) return null;

  const count = Number(duration[1]);
  if (!Number.isFinite(count) || count <= 0) return null;
  const end = new Date(Date.UTC(baseDate.year, baseDate.month - 1, baseDate.day));
  const unit = duration[2]!.toLowerCase();
  if (unit.startsWith("day")) {
    end.setUTCDate(end.getUTCDate() + count);
  } else if (unit.startsWith("month")) {
    const day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + count);
    end.setUTCDate(Math.min(day, daysInMonth(end.getUTCFullYear(), end.getUTCMonth())));
  } else {
    const month = end.getUTCMonth();
    const day = end.getUTCDate();
    end.setUTCDate(1);
    end.setUTCFullYear(end.getUTCFullYear() + count);
    end.setUTCDate(Math.min(day, daysInMonth(end.getUTCFullYear(), month)));
  }
  return `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, "0")}-${String(end.getUTCDate()).padStart(2, "0")}`;
}

export function formatCustomerPoValidUntil(value: string): string {
  const date = parseDate(value);
  if (!date) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(date.year, date.month - 1, date.day)));
}

function findDate(value: string) {
  const iso = value.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return parseDate(`${iso[1]}-${iso[2]}-${iso[3]}`);
  const dmy = value.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/);
  if (!dmy) return null;
  const year = dmy[3]!.length === 2 ? `20${dmy[3]}` : dmy[3]!;
  return parseDate(`${year}-${dmy[2]}-${dmy[1]}`);
}

function parseDate(value: string | null | undefined) {
  if (!value) return null;
  const text = value.trim();
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month - 1)) return null;
  return { year, month, day, iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}` };
}

function daysInMonth(year: number, zeroBasedMonth: number) {
  return new Date(Date.UTC(year, zeroBasedMonth + 1, 0)).getUTCDate();
}
