/**
 * Working time of the office. "Waited two working hours" is counted in these
 * hours, not on the wall clock: a request sent on Friday at 16:50 has waited
 * twenty working minutes by Monday 09:10, not sixty-four hours.
 *
 * One schedule for the demo: Monday to Friday, 09:00 to 17:00, company time.
 * In a real product this is a setting per business.
 */
export const TIME_ZONE = "America/Vancouver";
export const WORK_START_MINUTES = 9 * 60;
export const WORK_END_MINUTES = 17 * 60;

const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function local(instant: Date): { weekend: boolean; minutes: number } {
  const map: Record<string, string> = {};
  for (const part of partsFormat.formatToParts(instant)) map[part.type] = part.value;
  return {
    weekend: map.weekday === "Sat" || map.weekday === "Sun",
    minutes: Number(map.hour) * 60 + Number(map.minute),
  };
}

export function isWorkingTime(instant: Date): boolean {
  const { weekend, minutes } = local(instant);
  return !weekend && minutes >= WORK_START_MINUTES && minutes < WORK_END_MINUTES;
}

/** No point counting further: a request that waited two weeks is overdue at any threshold. */
const MAX_SPAN_MINUTES = 14 * 24 * 60;

/**
 * Working minutes between two instants.
 *
 * Counted minute by minute rather than with date arithmetic. Daylight saving,
 * weekends and midnight are then all handled by one condition, and there is
 * nowhere to get it subtly wrong. Two weeks is twenty thousand checks.
 */
export function workingMinutesBetween(from: Date, to: Date): number {
  const span = Math.min(Math.floor((to.getTime() - from.getTime()) / 60_000), MAX_SPAN_MINUTES);
  let worked = 0;
  for (let i = 0; i < span; i++) {
    if (isWorkingTime(new Date(from.getTime() + i * 60_000))) worked += 1;
  }
  return worked;
}

/** The next instant, minute-aligned, at which the office is open. Used by the demo clock. */
export function nextWorkingMorning(from: Date): Date {
  let cursor = new Date(Math.ceil((from.getTime() + 1) / 60_000) * 60_000);
  // Leave today's working hours first, then walk to the next opening.
  while (isWorkingTime(cursor)) cursor = new Date(cursor.getTime() + 60_000);
  while (!isWorkingTime(cursor)) cursor = new Date(cursor.getTime() + 60_000);
  return cursor;
}

/** The instant by which the office has been open for `minutes` more. Used by the demo clock. */
export function addWorkingMinutes(from: Date, minutes: number): Date {
  let cursor = from;
  for (let worked = 0; worked < minutes; ) {
    if (isWorkingTime(cursor)) worked += 1;
    cursor = new Date(cursor.getTime() + 60_000);
  }
  return cursor;
}
