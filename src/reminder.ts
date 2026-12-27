import { isWorkingTime, workingMinutesBetween } from "./working-hours.ts";

/**
 * The one rule this demo exists for: a request that has had no reply for two
 * working hours gets exactly one reminder.
 *
 * The rule knows nothing about the database or about how a notification is
 * delivered. It is handed "where the open requests are" and "where to send".
 * That is what lets the whole scenario run in a test with an in-memory list
 * and a fake clock.
 */
export const REMIND_AFTER_WORKING_MINUTES = 120;

export type OpenRequest = {
  id: number;
  number: string;
  what: string;
  createdAt: Date;
  /** When the owner was reminded; null means not yet. */
  remindedAt: Date | null;
};

export type Notification = { requestId: number; kind: "new" | "reminder"; title: string; body: string };

export type ReminderDeps = {
  /** Requests nobody has marked as answered. */
  listOpen(): OpenRequest[];
  /** Sets the mark only if it is not set. False means another run got there first. */
  markReminded(id: number, at: Date): boolean;
  notify(notification: Notification, at: Date): void;
};

export function isDue(request: OpenRequest, now: Date): boolean {
  if (request.remindedAt) return false;
  return workingMinutesBetween(request.createdAt, now) >= REMIND_AFTER_WORKING_MINUTES;
}

export function reminderFor(request: OpenRequest): Notification {
  return {
    requestId: request.id,
    kind: "reminder",
    title: "A request is still waiting",
    body: `${request.number} · no reply for 2 working hours · ${request.what.slice(0, 80)}`,
  };
}

export function checkReminders(deps: ReminderDeps, now: Date): { open: number; reminded: number } {
  const open = deps.listOpen();
  // Silent outside working hours. The threshold is only ever crossed during
  // working time, but a scheduler can arrive at 17:05 for a request that
  // crossed it at 16:59. That reminder waits for the morning.
  if (!isWorkingTime(now)) return { open: open.length, reminded: 0 };

  let reminded = 0;
  for (const request of open) {
    if (!isDue(request, now)) continue;
    // Mark first, send second: two runs in a row cannot send the same reminder
    // twice. A mark without a notification is the lesser evil; the request is
    // still on the waiting list.
    if (!deps.markReminded(request.id, now)) continue;
    deps.notify(reminderFor(request), now);
    reminded += 1;
  }
  return { open: open.length, reminded };
}
