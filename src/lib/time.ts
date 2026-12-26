import { getAppTimezone } from "@/lib/config";

export interface LocalTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: string;
}

export function getIstOffsetString(): string {
  return "+05:30";
}

export function getLocalTimeParts(
  date: Date = new Date(),
  timeZone: string = getAppTimezone(),
): LocalTimeParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "long",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "00";

  return {
    year: Number(pick("year")),
    month: Number(pick("month")),
    day: Number(pick("day")),
    hour: Number(pick("hour")) % 24,
    minute: Number(pick("minute")),
    second: Number(pick("second")),
    weekday: pick("weekday"),
  };
}

export function formatIsoInTimezone(
  date: Date = new Date(),
  timeZone: string = getAppTimezone(),
): string {
  const p = getLocalTimeParts(date, timeZone);
  const pad = (n: number): string => String(n).padStart(2, "0");
  const offset = timeZone === "Asia/Kolkata" ? getIstOffsetString() : "Z";
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}${offset}`;
}

export function formatDisplayDateTime(
  value: Date | string | null | undefined,
  locale: "kn-IN" | "en-IN" = "kn-IN",
  timeZone: string = getAppTimezone(),
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(locale, {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Parses an ISO-8601 datetime string into a UTC Date.
 * If the string omits a timezone offset (e.g. "2026-12-27T09:00:00"),
 * it is interpreted in Asia/Kolkata (+05:30).
 */
export function parseDateTimeInAppTimezone(input: string): Date | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);

  let normalized = trimmed;
  if (dateOnly) {
    normalized = `${trimmed}T09:00:00+05:30`;
  } else if (!hasTimezone) {
    const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
      ? `${trimmed}:00`
      : trimmed;
    normalized = `${withSeconds}+05:30`;
  }

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}
