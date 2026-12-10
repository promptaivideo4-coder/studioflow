/**
 * Booking date primitives shared by production code and the verification
 * suites.
 *
 * Two separate rules live here, and they must never be confused:
 *
 *   1. `bookingDateWindow` — what a **production** screen may offer. The
 *      server accepts a slot from today up to 90 days ahead
 *      (`studioflow_android_private.slots` returns `[]` outside that window,
 *      and `.ics`/RPC payloads quote IST times). The UI must use the same
 *      window or the customer is shown a date the backend will reject.
 *
 *   2. `safeFixtureDate` / `recentFixtureDate` — how a **test fixture** names a
 *      date. A hard-coded literal such as `'2026-11-18'` silently turns red the
 *      day it falls out of the window; that is a broken test, not a broken
 *      product. Fixtures now derive their dates from a computed offset so the
 *      suite keeps proving the real rule tomorrow.
 *
 * IST is the only calendar that matters for a salon in India, so every helper
 * formats in `Asia/Kolkata` rather than the machine's local timezone.
 */

/** Server-enforced bookable window, in days after the salon's IST today. */
export const BOOKING_WINDOW_DAYS = 90;

/** `YYYY-MM-DD` for a `Date`, in Asia/Kolkata (the salon's calendar day). */
export function istDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** `YYYY-MM-DD` for today, in Asia/Kolkata. */
export function istToday(): string {
  return istDateKey(new Date());
}

/**
 * Adds whole calendar days to a `YYYY-MM-DD` key without timezone drift.
 *
 * Noon UTC is used as the anchor so a +05:30 offset can never roll the result
 * onto the previous day, and -12:00 can never roll it forward.
 */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) throw new Error(`Invalid date key: ${dateKey}`);
  const [, y, m, d] = match;
  const anchor = Date.parse(`${y}-${m}-${d}T12:00:00Z`);
  if (!Number.isFinite(anchor)) throw new Error(`Invalid date key: ${dateKey}`);
  return new Date(anchor + Math.trunc(days) * 86_400_000).toISOString().slice(0, 10);
}

/** Difference in whole calendar days: `to - from`. */
export function daysBetweenDateKeys(from: string, to: string): number {
  const parse = (key: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
    if (!match) return Number.NaN;
    return Date.parse(`${match[1]}-${match[2]}-${match[3]}T12:00:00Z`);
  };
  const a = parse(from);
  const b = parse(to);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.NaN;
  return Math.round((b - a) / 86_400_000);
}

/** The first and last date a production booking screen may offer. */
export function bookingDateWindow(today: string = istToday()): { min: string; max: string } {
  return { min: today, max: addDaysToDateKey(today, BOOKING_WINDOW_DAYS) };
}

/** True when `dateKey` is inside the server-enforced bookable window. */
export function isBookableDateKey(dateKey: string, today: string = istToday()): boolean {
  const offset = daysBetweenDateKeys(today, dateKey);
  return Number.isFinite(offset) && offset >= 0 && offset <= BOOKING_WINDOW_DAYS;
}

/**
 * A date a **test fixture** can safely use for a future-looking booking.
 *
 * `offset` is clamped into `1..BOOKING_WINDOW_DAYS - 1` so a fixture can never
 * drift out of the server window as the calendar advances.
 */
export function safeFixtureDate(offset = 2, today: string = istToday()): string {
  const clamped = Math.min(Math.max(Math.trunc(offset), 1), BOOKING_WINDOW_DAYS - 1);
  return addDaysToDateKey(today, clamped);
}

/**
 * A date a **test fixture** can safely use for "an appointment in the past".
 * Always before IST today, and never dependent on the month or year.
 */
export function recentFixtureDate(daysAgo = 3, today: string = istToday()): string {
  const clamped = Math.min(Math.max(Math.trunc(daysAgo), 1), BOOKING_WINDOW_DAYS);
  return addDaysToDateKey(today, -clamped);
}

export interface CalendarLinkInput {
  title: string;
  /** `YYYY-MM-DD` in IST. */
  date: string;
  /** `HH:mm` in IST (24-hour). */
  time: string;
  durationMinutes?: number;
  details?: string;
  location?: string;
}

/**
 * Google Calendar "add event" link for a confirmed appointment.
 *
 * Times are quoted in IST with an explicit `+05:30` offset, because Google
 * interprets a floating `YYYYMMDDTHHMMSS` in the *viewer's* timezone — a
 * customer travelling abroad would otherwise be reminded at the wrong hour.
 */
export function googleCalendarUrl({ title, date, time, durationMinutes = 30, details = '', location = '' }: CalendarLinkInput): string {
  const key = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const clock = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!key || !clock) throw new Error('Calendar export needs a valid date and time.');
  const [, y, m, d] = key;
  const startMinutes = Number(clock[1]) * 60 + Number(clock[2]);
  const total = startMinutes + Math.max(1, Math.trunc(durationMinutes));
  const startDay = new Date(Date.parse(`${y}-${m}-${d}T12:00:00Z`) + Math.floor(total / 1440) * 86_400_000);
  const endDayKey = startDay.toISOString().slice(0, 10).replace(/-/g, '');
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = (dayKey: string, minutes: number) =>
    `${dayKey}T${pad(Math.floor((minutes % 1440) / 60))}${pad(minutes % 60)}00+05:30`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${stamp(`${y}${m}${d}`, startMinutes)}/${stamp(endDayKey, total % 1440)}`,
    ctz: 'Asia/Kolkata',
  });
  if (details) params.set('details', details);
  if (location) params.set('location', location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
