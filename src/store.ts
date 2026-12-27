import { DatabaseSync } from "node:sqlite";
import { type Notification, type OpenRequest, type ReminderDeps, checkReminders } from "./reminder.ts";

/**
 * Everything that touches SQLite. Times are stored as integer milliseconds in
 * UTC and turned into company time only when shown.
 *
 * "Answered" is one nullable column, not a status enum: the demo has a single
 * question to answer about a request — has somebody replied yet.
 */
export type RequestRow = {
  id: number;
  number: string;
  name: string;
  phone: string;
  what: string;
  area: string;
  createdAt: Date;
  remindedAt: Date | null;
  answeredAt: Date | null;
};

export type HistoryRow = { kind: "received" | "notified" | "reminded" | "answered"; at: Date };
export type NotificationRow = Notification & { id: number; number: string; at: Date };
export type NewRequest = { name: string; phone: string; what: string; area: string };

const SCHEMA = `
create table if not exists requests (
  id integer primary key autoincrement,
  number text not null unique,
  name text not null,
  phone text not null,
  what text not null,
  area text not null,
  created_at integer not null,
  reminded_at integer,
  answered_at integer
);
create table if not exists history (
  id integer primary key autoincrement,
  request_id integer not null references requests(id) on delete cascade,
  kind text not null check (kind in ('received','notified','reminded','answered')),
  at integer not null
);
create table if not exists notifications (
  id integer primary key autoincrement,
  request_id integer not null references requests(id) on delete cascade,
  kind text not null check (kind in ('new','reminder')),
  title text not null,
  body text not null,
  at integer not null
);
create table if not exists settings (key text primary key, value text not null);
`;

type Raw = Record<string, string | number | null>;
const date = (value: unknown): Date | null => (typeof value === "number" ? new Date(value) : null);

function toRequest(row: Raw): RequestRow {
  return {
    id: Number(row.id),
    number: String(row.number),
    name: String(row.name),
    phone: String(row.phone),
    what: String(row.what),
    area: String(row.area),
    createdAt: new Date(Number(row.created_at)),
    remindedAt: date(row.reminded_at),
    answeredAt: date(row.answered_at),
  };
}

export function openStore(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec("pragma foreign_keys = on;");
  db.exec(SCHEMA);

  const history = (requestId: number, kind: HistoryRow["kind"], at: Date) =>
    db.prepare("insert into history (request_id, kind, at) values (?, ?, ?)").run(requestId, kind, at.getTime());

  const notify = (n: Notification, at: Date) => {
    db.prepare("insert into notifications (request_id, kind, title, body, at) values (?, ?, ?, ?, ?)").run(
      n.requestId, n.kind, n.title, n.body, at.getTime(),
    );
    history(n.requestId, n.kind === "new" ? "notified" : "reminded", at);
  };

  const reminderDeps: ReminderDeps = {
    listOpen(): OpenRequest[] {
      const rows = db.prepare("select * from requests where answered_at is null order by created_at").all() as Raw[];
      return rows.map(toRequest);
    },
    markReminded(id, at) {
      const result = db
        .prepare("update requests set reminded_at = ? where id = ? and reminded_at is null and answered_at is null")
        .run(at.getTime(), id);
      return Number(result.changes) === 1;
    },
    notify,
  };

  return {
    /** A new request from the form: stored, logged, and the owner is notified. */
    create(input: NewRequest, at: Date): RequestRow {
      const next = Number((db.prepare("select coalesce(max(id), 0) + 1 as n from requests").get() as Raw).n);
      const number = `R-${String(100 + next)}`;
      const result = db
        .prepare("insert into requests (number, name, phone, what, area, created_at) values (?, ?, ?, ?, ?, ?)")
        .run(number, input.name, input.phone, input.what, input.area, at.getTime());
      const id = Number(result.lastInsertRowid);
      history(id, "received", at);
      notify({ requestId: id, kind: "new", title: "New website request", body: `${number} · ${input.what.slice(0, 80)}` }, at);
      return toRequest(db.prepare("select * from requests where id = ?").get(id) as Raw);
    },

    get(id: number): RequestRow | null {
      const row = db.prepare("select * from requests where id = ?").get(id) as Raw | undefined;
      return row ? toRequest(row) : null;
    },

    list(): RequestRow[] {
      return (db.prepare("select * from requests order by created_at desc").all() as Raw[]).map(toRequest);
    },

    historyOf(id: number): HistoryRow[] {
      const rows = db.prepare("select kind, at from history where request_id = ? order by at, id").all(id) as Raw[];
      return rows.map((row) => ({ kind: row.kind as HistoryRow["kind"], at: new Date(Number(row.at)) }));
    },

    notifications(limit = 20): NotificationRow[] {
      const rows = db
        .prepare(
          "select n.*, r.number from notifications n join requests r on r.id = n.request_id order by n.at desc, n.id desc limit ?",
        )
        .all(limit) as Raw[];
      return rows.map((row) => ({
        id: Number(row.id),
        requestId: Number(row.request_id),
        kind: row.kind as Notification["kind"],
        title: String(row.title),
        body: String(row.body),
        number: String(row.number),
        at: new Date(Number(row.at)),
      }));
    },

    /** Somebody replied. False if it was already marked. */
    markAnswered(id: number, at: Date): boolean {
      const result = db.prepare("update requests set answered_at = ? where id = ? and answered_at is null").run(at.getTime(), id);
      if (Number(result.changes) !== 1) return false;
      history(id, "answered", at);
      return true;
    },

    checkReminders(now: Date) {
      return checkReminders(reminderDeps, now);
    },

    getSetting(key: string): string | null {
      const row = db.prepare("select value from settings where key = ?").get(key) as Raw | undefined;
      return row ? String(row.value) : null;
    },

    setSetting(key: string, value: string | null) {
      if (value === null) db.prepare("delete from settings where key = ?").run(key);
      else db.prepare("insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value").run(key, value);
    },

    clear() {
      db.exec("delete from notifications; delete from history; delete from requests; delete from settings; delete from sqlite_sequence;");
    },

    close() {
      db.close();
    },
  };
}

export type Store = ReturnType<typeof openStore>;
