import type { Store } from "./store.ts";
import { addWorkingMinutes, nextWorkingMorning } from "./working-hours.ts";

/**
 * Demo-only parts: the clock you can move by hand and the invented data.
 *
 * A reminder that fires after two working hours cannot be shown in a
 * ninety-second walkthrough on a real clock. The demo keeps its own "now" in
 * the settings table; every screen and every rule reads the time from here.
 */
export const COMPANY = "Sample Cleaning Co.";

/** Tuesday 8 June 2027, 09:05 company time (UTC-7). A fixed start keeps the walkthrough repeatable. */
const START = Date.UTC(2027, 5, 8, 16, 5);

export function now(store: Store): Date {
  const saved = store.getSetting("clock");
  return new Date(saved ? Number(saved) : START);
}

/** How often a scheduler would run the reminder check in production. */
const TICK_MINUTES = 5;

/**
 * Moves the clock in five-minute ticks and runs the check at each one, the way
 * a scheduler would. One big jump would stamp every reminder with the end of
 * the jump instead of the moment it was really due.
 */
function runUntil(store: Store, target: Date) {
  let cursor = now(store).getTime();
  while (cursor < target.getTime()) {
    cursor = Math.min(cursor + TICK_MINUTES * 60_000, target.getTime());
    store.checkReminders(new Date(cursor));
  }
  store.setSetting("clock", String(target.getTime()));
}

export function advance(store: Store, minutes: number) {
  runUntil(store, new Date(now(store).getTime() + minutes * 60_000));
}

export function advanceWorking(store: Store, minutes: number) {
  runUntil(store, addWorkingMinutes(now(store), minutes));
}

export function toNextMorning(store: Store) {
  runUntil(store, nextWorkingMorning(now(store)));
}

/** Invented customers. Names are placeholders and phone numbers use the reserved 555 range. */
const SAMPLES = [
  { minutesAgo: 190, name: "Sample Customer A", phone: "(604) 555-0117", what: "Office and janitorial, three evenings a week", area: "Richmond", answer: 25 },
  { minutesAgo: 135, name: "Sample Customer B", phone: "(604) 555-0128", what: "Post-construction clean, retail unit", area: "Vancouver", answer: null },
  { minutesAgo: 20, name: "Sample Customer C", phone: "(604) 555-0133", what: "Deep clean, three-bedroom house", area: "Surrey", answer: null },
] as const;

export function seed(store: Store) {
  store.clear();
  // The morning is replayed in order, so the first screen already shows one
  // answered request, one reminded and one fresh, each with honest times.
  const end = START + 195 * 60_000;
  store.setSetting("clock", String(START));
  for (const sample of SAMPLES) {
    const at = new Date(end - sample.minutesAgo * 60_000);
    runUntil(store, at);
    const request = store.create(sample, at);
    if (sample.answer !== null) store.markAnswered(request.id, new Date(at.getTime() + sample.answer * 60_000));
  }
  runUntil(store, new Date(end));
}
