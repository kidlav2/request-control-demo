import { COMPANY } from "./demo.ts";
import type { HistoryRow, NotificationRow, RequestRow } from "./store.ts";
import { TIME_ZONE, isWorkingTime, workingMinutesBetween } from "./working-hours.ts";

/** Server-rendered HTML, no client framework: the screens are three lists and a form. */
export const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const timeFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, weekday: "long", month: "long", day: "numeric" });
const time = (d: Date) => timeFormat.format(d);

function waited(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const CSS = `
:root{--ink:#182022;--muted:#657175;--line:#d9e0df;--ground:#f5f7f6;--panel:#fff;--green:#17735e;--mint:#dff1ec;--amber:#b96d15;--amber-wash:#fbf1e2;--blue:#295c94;--ice:#e8f1f4;--nav:#123d38}
*{box-sizing:border-box}body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif}
.wrap{max-width:460px;margin:0 auto;min-height:100vh;padding-bottom:84px}
header{background:var(--nav);color:#f7fffc;padding:16px 20px}header small{display:block;opacity:.75;font-size:12px;letter-spacing:.04em;text-transform:uppercase}header b{font-size:19px}
main{padding:16px}.note{background:var(--ice);color:var(--blue);border-radius:8px;padding:10px 12px;font-size:13px;margin-bottom:14px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px 16px;margin-bottom:10px;display:block;color:inherit;text-decoration:none}
.label{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.value{font-size:22px;font-weight:700;margin-top:2px}.warn{color:var(--amber);font-size:14px;margin-top:4px}
h2{font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin:18px 2px 8px;font-weight:600}
.row{display:flex;justify-content:space-between;align-items:center;gap:10px}.num{font-size:12px;color:var(--muted);white-space:nowrap}
.pill{border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;white-space:nowrap}.new{background:var(--ice);color:var(--blue)}.wait{background:var(--amber-wash);color:var(--amber)}.done{background:var(--mint);color:var(--green)}
.who{font-weight:600;margin-top:8px}.meta{color:var(--muted);font-size:13px;margin-top:6px}.remind{margin-top:10px;padding-top:10px;border-top:1px solid var(--line);color:var(--amber);font-size:13px}
button,.btn{font:inherit;border:0;border-radius:8px;padding:11px 14px;font-size:15px;font-weight:600;cursor:pointer;background:var(--green);color:#fff;text-decoration:none;display:inline-block}
button.ghost{background:var(--panel);color:var(--ink);border:1px solid var(--line)}form.inline{display:inline}
label{display:block;font-size:13px;color:var(--muted);margin:12px 0 4px}input,textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:#fff}
.clock{font-size:26px;font-weight:700}.btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
ul.log{list-style:none;margin:0;padding:0}ul.log li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line);font-size:14px}ul.log li:first-child{border-top:0}
nav{position:fixed;bottom:0;left:0;right:0;background:var(--panel);border-top:1px solid var(--line)}nav div{max-width:460px;margin:0 auto;display:flex}
nav a{flex:1;text-align:center;padding:14px 4px;font-size:13px;color:var(--muted);text-decoration:none}nav a.on{color:var(--green);font-weight:700}
footer{color:var(--muted);font-size:12px;padding:0 18px 18px}
`;

export function page(title: string, tab: "requests" | "form" | "demo", body: string): string {
  const link = (href: string, key: string, text: string) => `<a href="${href}" class="${tab === key ? "on" : ""}">${text}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — request control demo</title><style>${CSS}</style></head><body><div class="wrap">
<header><small>Quote requests · sample</small><b>${esc(COMPANY)}</b></header>
<main><div class="note">Demo on sample data. The customers and requests are invented, and nothing is sent to anyone: notifications appear as an on-screen log.</div>${body}</main>
<footer>Requests come in from the website form. The owner gets a notification for each new one, and one reminder if a request has had no reply for 2 working hours (Mon–Fri, 9 AM–5 PM).</footer>
</div><nav><div>${link("/", "requests", "Requests")}${link("/form", "form", "Website form")}${link("/demo", "demo", "Demo clock")}</div></nav></body></html>`;
}

function badge(request: RequestRow, now: Date): string {
  if (request.answeredAt) return `<span class="pill done">Answered</span>`;
  const minutes = workingMinutesBetween(request.createdAt, now);
  return request.remindedAt
    ? `<span class="pill wait">Waiting ${waited(minutes)}</span>`
    : `<span class="pill new">New · ${waited(minutes)}</span>`;
}

function card(request: RequestRow, now: Date): string {
  return `<a class="card" href="/requests/${request.id}"><div class="row"><span class="num">${esc(request.number)}</span>${badge(request, now)}</div>
<div class="who">${esc(request.name)}</div><div>${esc(request.what)}</div>
<div class="meta">${esc(request.area)} · received ${time(request.createdAt)}${request.answeredAt ? ` · answered ${time(request.answeredAt)}` : ""}</div>
${request.remindedAt && !request.answeredAt ? `<div class="remind">Reminder sent at ${time(request.remindedAt)}: no reply for 2 working hours</div>` : ""}</a>`;
}

export function overview(requests: RequestRow[], notifications: NotificationRow[], now: Date): string {
  const open = requests.filter((r) => !r.answeredAt);
  const late = open.filter((r) => r.remindedAt).length;
  const answered = requests.filter((r) => r.answeredAt);
  return page("Requests", "requests", `
<div class="card"><div class="label">Needs attention</div>
<div class="value">${open.length === 0 ? "Everyone has a reply" : `${open.length} ${open.length === 1 ? "request" : "requests"} waiting for a reply`}</div>
${late > 0 ? `<div class="warn">${late} ${late === 1 ? "has" : "have"} waited more than 2 working hours</div>` : ""}
<div class="meta">${dayFormat.format(now)}, ${time(now)} · ${isWorkingTime(now) ? "office is open" : "office is closed, reminders wait"}</div></div>
${open.length ? `<h2>Waiting for a reply</h2>${open.map((r) => card(r, now)).join("")}` : ""}
${answered.length ? `<h2>Answered</h2>${answered.map((r) => card(r, now)).join("")}` : ""}
<h2>Notifications to the owner</h2><div class="card"><ul class="log">${
    notifications.map((n) => `<li><span><b>${esc(n.title)}</b><br>${esc(n.body)}</span><span class="num">${time(n.at)}</span></li>`).join("") || "<li>Nothing yet</li>"
  }</ul></div>`);
}

const HISTORY_TEXT: Record<HistoryRow["kind"], string> = {
  received: "Request received from the website form",
  notified: "Owner notified about the new request",
  reminded: "Reminder sent: no reply for 2 working hours",
  answered: "Marked as answered",
};

export function detail(request: RequestRow, history: HistoryRow[], now: Date): string {
  return page(request.number, "requests", `
<div class="card"><div class="row"><span class="num">${esc(request.number)}</span>${badge(request, now)}</div>
<div class="who">${esc(request.name)}</div><div>${esc(request.what)}</div>
<div class="meta">${esc(request.area)} · ${esc(request.phone)}</div>
${request.answeredAt ? "" : `<form method="post" action="/requests/${request.id}/answered" style="margin-top:14px"><button>Mark as answered</button></form>
<div class="meta">Call or text the customer yourself, then mark the request. It leaves the waiting list.</div>`}</div>
<h2>History</h2><div class="card"><ul class="log">${history.map((h) => `<li><span>${HISTORY_TEXT[h.kind]}</span><span class="num">${time(h.at)}</span></li>`).join("")}</ul></div>
<a class="btn" href="/" style="background:#fff;color:var(--ink);border:1px solid var(--line)">Back to requests</a>`);
}

export function form(sent: boolean): string {
  return page("Website form", "form", sent
    ? `<div class="card"><div class="value">Request received</div><div class="meta">This is what the customer sees. On the owner's side the request is already in the list and a notification has gone out.</div>
<div class="btns"><a class="btn" href="/">See it in the list</a></div></div>`
    : `<div class="card"><div class="label">Stands in for the form on the business's own website</div>
<form method="post" action="/requests"><label for="name">Your name</label><input id="name" name="name" required maxlength="80" value="Sample Customer D">
<label for="phone">Phone</label><input id="phone" name="phone" required maxlength="30" value="(604) 555-0142">
<label for="what">What needs cleaning</label><textarea id="what" name="what" rows="3" required maxlength="500">Move-out clean, two-bedroom condo. Oven and fridge too.</textarea>
<label for="area">Area</label><input id="area" name="area" required maxlength="60" value="Burnaby">
<div class="btns"><button>Send request</button></div></form></div>`);
}

export function demo(now: Date): string {
  const post = (action: string, text: string, ghost = true) =>
    `<form class="inline" method="post" action="${action}"><button class="${ghost ? "ghost" : ""}">${text}</button></form>`;
  return page("Demo clock", "demo", `
<div class="card"><div class="label">Demo clock · company time</div><div class="clock">${time(now)}</div>
<div class="meta">${dayFormat.format(now)} · ${isWorkingTime(now) ? "working hours: reminders can go out" : "outside working hours: reminders wait"}</div>
<div class="btns">${post("/clock/half-hour", "+30 minutes")}${post("/clock/two-working-hours", "+2 working hours", false)}${post("/clock/next-morning", "Next working morning")}</div>
<div class="meta">Two working hours cannot pass in a short walkthrough, so this demo moves its own clock. On the way it runs the reminder check every five minutes, as a scheduler would for a real business.</div></div>
<div class="card"><div class="label">Start over</div><div class="btns">${post("/reset", "Reset sample data")}</div></div>`);
}
