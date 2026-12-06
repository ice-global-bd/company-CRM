/**
 * The demonstration's records, read from dummy.json. Edit that file to change
 * what the demonstration shows. Everything in it is made up.
 */
import { defaultVisaTypes } from "@/config/visa";
import type { CrmRecords, ResourceName } from "../types";
import dummy from "./dummy.json";

const DHAKA = 6 * 3_600_000;
const relative = /^@(?:now-(\d+)m|([+-]\d+) (\d\d):(\d\d))$/;

/** Turns "@-3 14:30" or "@now-45m" into a real date, counted from today. */
function toDate(value: string) {
  const match = relative.exec(value);
  if (!match) return value;
  const [, minutesAgo, days, hour, minute] = match;
  if (minutesAgo)
    return new Date(Date.now() - Number(minutesAgo) * 60_000).toISOString();
  const day = new Date(Date.now() + DHAKA);
  day.setUTCDate(day.getUTCDate() + Number(days));
  day.setUTCHours(Number(hour), Number(minute), 0, 0);
  return new Date(day.getTime() - DHAKA).toISOString();
}

const records = JSON.parse(JSON.stringify(dummy), (_key, value) =>
  typeof value === "string" ? toDate(value) : value,
);

export const fixtures = {
  ...records,
  // Checklists and stages are configuration, shared with the rest of the app.
  visaTypes: structuredClone(defaultVisaTypes),
} as { [K in ResourceName]: CrmRecords[K][] };

/** An illustration only: there is no agreed forecasting rule yet. */
export const demoForecast = records.forecast as CrmRecords["invoices"]["total"];
