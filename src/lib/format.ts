import type { Money } from "@/data/types";

const TZ = "Asia/Dhaka";
export const EMPTY = "—";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
});
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const formatDate = (iso?: string) =>
  iso ? dateFormat.format(new Date(iso)) : EMPTY;
export const formatTime = (iso?: string) =>
  iso ? timeFormat.format(new Date(iso)) : EMPTY;
export const formatDateTime = (iso?: string) =>
  iso ? `${formatDate(iso)}, ${formatTime(iso)}` : EMPTY;

/** Calendar day in Asia/Dhaka as YYYY-MM-DD. */
export const dayKey = (value: string | Date) =>
  dayKeyFormat.format(new Date(value));

export function relativeTime(iso: string) {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 1440)
    return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}

export function formatMoney(money?: Money | null) {
  if (!money) return EMPTY;
  return `${money.currency} ${money.amount.toLocaleString("en-US")}`;
}

/** Reads a date or date-time input value as Asia/Dhaka (UTC+6). */
export function fromDhakaInput(value: string) {
  return new Date(
    `${value.length === 10 ? `${value}T09:00` : value}:00+06:00`,
  ).toISOString();
}

export function toDhakaInput(iso: string) {
  return new Date(new Date(iso).getTime() + 6 * 3600000)
    .toISOString()
    .slice(0, 16);
}

export const maskPhone = (phone?: string) =>
  phone ? `${phone.slice(0, 8)}••••${phone.slice(-2)}` : "Not provided";
export const maskEmail = (email?: string) =>
  email ? `${email.slice(0, 2)}•••@${email.split("@")[1]}` : "Not provided";

export function initials(name: string) {
  if (name === "Unassigned") return "—";
  const words = name
    .replace(/^Demo /, "")
    .split(/\s+/)
    .filter(Boolean);
  const first = Array.from(words[0] ?? "?");
  if (/^\d+$/.test(words[1] ?? ""))
    return `${first[0]}${Number(words[1])}`.toUpperCase();
  const second = words[1] ? Array.from(words[1])[0] : first[1];
  return `${first[0]}${second ?? ""}`.toUpperCase();
}
