import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { advance, advanceWorking, now, seed, toNextMorning } from "./demo.ts";
import { type Store, openStore } from "./store.ts";
import * as views from "./views.ts";

/**
 * One small HTTP server on Node's own `http`: five screens do not need a
 * framework, and a reader can follow every route in one file.
 *
 * Every change is a POST followed by a redirect, so the browser's back button
 * and refresh never repeat an action.
 */
const MAX_BODY = 4_000;

async function formBody(request: IncomingMessage): Promise<URLSearchParams> {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > MAX_BODY) throw new Error("body too large");
  }
  return new URLSearchParams(raw);
}

const html = (response: ServerResponse, body: string, status = 200) => {
  response.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(body);
};
const redirect = (response: ServerResponse, to: string) => {
  response.writeHead(303, { location: to });
  response.end();
};

export function createApp(store: Store) {
  return async function handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", "http://localhost");
    const path = url.pathname;
    const method = request.method ?? "GET";
    const clock = now(store);

    try {
      if (method === "GET" && path === "/") return html(response, views.overview(store.list(), store.notifications(), clock));
      if (method === "GET" && path === "/form") return html(response, views.form(url.searchParams.has("sent")));
      if (method === "GET" && path === "/demo") return html(response, views.demo(clock));

      const detail = /^\/requests\/(\d+)$/.exec(path);
      if (method === "GET" && detail) {
        const found = store.get(Number(detail[1]));
        if (!found) return html(response, views.page("Not found", "requests", `<div class="card">No such request.</div>`), 404);
        return html(response, views.detail(found, store.historyOf(found.id), clock));
      }

      if (method === "POST" && path === "/requests") {
        const body = await formBody(request);
        const field = (name: string, max: number) => (body.get(name) ?? "").trim().slice(0, max);
        const input = { name: field("name", 80), phone: field("phone", 30), what: field("what", 500), area: field("area", 60) };
        if (!input.name || !input.phone || !input.what || !input.area) return redirect(response, "/form");
        store.create(input, clock);
        return redirect(response, "/form?sent");
      }

      const answered = /^\/requests\/(\d+)\/answered$/.exec(path);
      if (method === "POST" && answered) {
        store.markAnswered(Number(answered[1]), clock);
        return redirect(response, `/requests/${answered[1]}`);
      }

      if (method === "POST" && path === "/clock/half-hour") {
        advance(store, 30);
        return redirect(response, "/");
      }
      if (method === "POST" && path === "/clock/two-working-hours") {
        advanceWorking(store, 120);
        return redirect(response, "/");
      }
      if (method === "POST" && path === "/clock/next-morning") {
        toNextMorning(store);
        return redirect(response, "/");
      }
      if (method === "POST" && path === "/reset") {
        seed(store);
        return redirect(response, "/");
      }

      return html(response, views.page("Not found", "requests", `<div class="card">Nothing here.</div>`), 404);
    } catch {
      return html(response, views.page("Error", "requests", `<div class="card">Something went wrong with that request.</div>`), 400);
    }
  };
}

// Started directly (`npm run dev`), not imported by a test.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const store = openStore(process.env.DB_FILE ?? "demo.sqlite");
  if (store.list().length === 0) seed(store);
  const port = Number(process.env.PORT ?? 3210);
  createServer(createApp(store)).listen(port, "127.0.0.1", () => {
    console.log(`Request control demo: http://localhost:${port}`);
  });
}
