import type { Classification, Slot } from "./types";

export type RequestedTime = NonNullable<Classification["requested_time"]>;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const IST_OFFSET = 5.5 * 3600_000, DAY = 86_400_000;

/** Dates here are midnight UTC standing for a calendar day in India. */
const todayInIndia = (now: Date) => new Date(Math.floor((now.getTime() + IST_OFFSET) / DAY) * DAY);
const plus = (d: Date, days: number) => new Date(d.getTime() + days * DAY);
const latest = (...ds: (Date | null)[]) => ds.reduce<Date>((a, b) => (b && b > a ? b : a), new Date(0));
/** New Year's Day and Republic Day, as MM-DD. */
const isHoliday = (d: Date) => ["01-01", "01-26"].includes(isoDay(d).slice(5));
const workday = (d: Date) => { while ([0, 6].includes(d.getUTCDay()) || isHoliday(d)) d = plus(d, 1); return d; };
/** Today in the simulation. Staying silent moves it ahead of the real date. */
export const simulatedNow = (day: number, now = new Date()) => new Date(now.getTime() + day * DAY);
export const hasPassed = (s: Slot, now: Date) => Date.parse(s.iso) <= now.getTime();
const onOrAfter = (d: Date, weekday: number) => plus(d, (weekday - d.getUTCDay() + 7) % 7);
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function slot(d: Date, hour: number): Slot {
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d).replace(",", "");
  return { label: `${date}, ${String(hour).padStart(2, "0")}:00 IST`, iso: new Date(d.getTime() + hour * 3600_000 - IST_OFFSET).toISOString() };
}

/** "Next week" in their own words always counts, even if the model filled in only a weekday. */
export function withStatedWeek(t: RequestedTime | null, text: string): RequestedTime | null {
  if (t?.week || t?.date || !/\bnext week\b|अगले (?:हफ़्ते|हफ्ते|सप्ताह)|पुढच्या आठवड्यात|पुढील आठवड्यात|(?:వచ్చే|తదుపరి|తర్వాతి) వారం/iu.test(text) || /\b(?:not|before|than) next week\b/i.test(text)) return t;
  return { date: null, after: false, hour_24: null, ...t, day: t?.day === "today" || t?.day === "tomorrow" ? null : t?.day ?? null, week: "next_week" };
}

/** True if they named one day, so there is nothing left to choose. */
export const namesDay = (t: RequestedTime | null) => !!t && !t.after && !!(t.day || t.date);

/** The first day that fits what they said, or null if they said nothing about when. */
function earliest(t: RequestedTime | null, floor: Date | null, now: Date): Date | null {
  if (!t) return null;
  const today = todayInIndia(now), tomorrow = plus(today, 1);
  if (t.date && t.date.month >= 1 && t.date.month <= 12 && t.date.day >= 1 && t.date.day <= 31) {
    let d = new Date(Date.UTC(today.getUTCFullYear(), t.date.month - 1, t.date.day));
    if (d < today) d = new Date(Date.UTC(today.getUTCFullYear() + 1, t.date.month - 1, t.date.day));
    return latest(tomorrow, plus(d, t.after ? 1 : 0));
  }
  const monday = plus(today, -((today.getUTCDay() + 6) % 7));
  const week = t.week && {
    this_week: tomorrow, next_week: plus(monday, 7), week_after_next: plus(monday, 14),
    next_month: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)), later: plus(today, 14),
  }[t.week];
  if (t.day && t.day !== "today" && t.day !== "tomorrow") {
    // A weekday on its own means the next one that is not before anything they said earlier.
    let d = onOrAfter(latest(tomorrow, week || floor), WEEKDAYS.indexOf(t.day));
    if (!week && !t.after && isHoliday(d)) d = plus(d, 7);
    return plus(d, t.after ? 1 : 0);
  }
  if (t.day) return plus(tomorrow, t.after ? 1 : 0);
  return week || null;
}

/**
 * Mock slots in India time, on weekdays. Nothing is written to any calendar.
 * `exact` is the time to book if they named a day, or null if that day is a holiday. `options` are two times to choose from.
 */
export function planSlots(t: RequestedTime | null, notBefore: string | null, now = new Date()): { exact: Slot | null; options: [Slot, Slot]; notBefore: string | null } {
  const floor = notBefore ? new Date(`${notBefore}T00:00:00Z`) : null;
  const wanted = earliest(t, floor, now);
  const day = workday(wanted ?? latest(plus(todayInIndia(now), 1), floor));
  const h = t?.hour_24 ?? null, hour = h !== null && h >= 9 && h <= 18 ? h : null;
  const exact = namesDay(t) && !(wanted && isHoliday(wanted)) ? slot(day, hour ?? 11) : null;
  const second = exact && hour === null ? slot(day, 15) : slot(workday(plus(day, 1)), hour ?? 15);
  return { exact, options: [slot(day, hour ?? 11), second], notBefore: wanted ? isoDay(wanted) : notBefore };
}
/** Used when they turn down both offered times. */
export const dayAfter = (s: Slot) => isoDay(plus(todayInIndia(new Date(s.iso)), 1));

export const pickSlot = (day: RequestedTime["day"], hour: number | null, now = new Date()): Slot =>
  planSlots({ day: day ?? "tomorrow", week: null, date: null, after: false, hour_24: hour }, null, now).exact ?? planSlots(null, null, now).options[0];
