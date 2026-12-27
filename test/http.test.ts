import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { seed } from "../src/demo.ts";
import { createApp } from "../src/server.ts";
import { openStore } from "../src/store.ts";

describe("the screens, over HTTP", () => {
  const store = openStore();
  const server = createServer(createApp(store));
  let base = "";

  before(async () => {
    seed(store);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => server.close());

  const post = (path: string, body = "") =>
    fetch(base + path, { method: "POST", body, redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" } });

  it("opens on a list with one reminded and one fresh request", async () => {
    const page = await (await fetch(base + "/")).text();
    assert.match(page, /2 requests waiting for a reply/);
    assert.match(page, /1 has waited more than 2 working hours/);
    assert.match(page, /Sample Cleaning Co\./);
  });

  it("takes a request from the form and notifies the owner", async () => {
    const sent = await post("/requests", "name=Sample+Customer+D&phone=(604)+555-0142&what=Move-out+clean&area=Burnaby");
    assert.equal(sent.status, 303);
    const page = await (await fetch(base + "/")).text();
    assert.match(page, /3 requests waiting for a reply/);
    assert.match(page, /New website request/);
  });

  it("reminds after the clock moves two working hours, then closes the request", async () => {
    await post("/clock/two-working-hours");
    const list = await (await fetch(base + "/")).text();
    assert.match(list, /3 have waited more than 2 working hours/);
    const id = store.list().find((r) => r.name === "Sample Customer D")?.id;
    assert.equal((await post(`/requests/${id}/answered`)).status, 303);
    const detail = await (await fetch(`${base}/requests/${id}`)).text();
    assert.match(detail, /Marked as answered/);
    assert.doesNotMatch(detail, /<button>Mark as answered/);
  });

  it("escapes what a customer typed", async () => {
    await post("/requests", "name=%3Cscript%3Ealert(1)%3C%2Fscript%3E&phone=555&what=x%20y&area=z");
    const page = await (await fetch(base + "/")).text();
    assert.doesNotMatch(page, /<script>alert/);
    assert.match(page, /&lt;script&gt;alert/);
  });

  it("answers 404 for a request that does not exist", async () => {
    assert.equal((await fetch(base + "/requests/99999")).status, 404);
  });
});
