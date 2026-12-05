export interface ResolveDateValueOptions {
  base: "today" | string;
  offsetDays?: number;
  format: string;
  locales?: Readonly<Record<string, string>>;
  locale: string;
  today: string;
}

export type ResolveDateValueResult =
  | { resolved: true; value: string }
  | { resolved: false; message: string };

/*
Resolves a calendar date using a supplied run date and format.
---
Inputs: Date options, including the run's local date in YYYY-MM-DD form.
---
Output: Formatted date or a validation failure.
*/
export function resolveDateValue(options: ResolveDateValueOptions): ResolveDateValueResult {
  const base = options.base === "today" ? options.today : options.base;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(base);
  const offset = options.offsetDays ?? 0;
  if (!match || !Number.isSafeInteger(offset)) {
    return { resolved: false, message: "Date must be YYYY-MM-DD and offset must be a safe integer." };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { resolved: false, message: "Date must be a valid calendar date." };
  }
  date.setUTCDate(date.getUTCDate() + offset);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) {
    return { resolved: false, message: "Date offset is outside the supported range." };
  }
  let locale: string;
  try {
    locale = Intl.getCanonicalLocales(options.locale)[0] ?? options.locale;
  } catch {
    return { resolved: false, message: "Locale must be a valid language tag." };
  }
  let format = options.format;
  try {
    for (const [key, value] of Object.entries(options.locales ?? {})) {
      if (Intl.getCanonicalLocales(key)[0] === locale) {
        format = value;
        break;
      }
    }
  } catch {
    return { resolved: false, message: "Locale override must be a valid language tag." };
  }
  if (!/^(?=.*yyyy)(?=.*MM)(?=.*dd)(?:yyyy|MM|dd|[ /.,-])+$/.test(format)) {
    return { resolved: false, message: "Format must contain yyyy, MM, and dd, with supported separators." };
  }
  const values: Record<string, string> = {
    yyyy: String(date.getUTCFullYear()).padStart(4, "0"),
    MM: String(date.getUTCMonth() + 1).padStart(2, "0"),
    dd: String(date.getUTCDate()).padStart(2, "0"),
  };
  return { resolved: true, value: format.replace(/yyyy|MM|dd/g, (token) => values[token] ?? "") };
}
