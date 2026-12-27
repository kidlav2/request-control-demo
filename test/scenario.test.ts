import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openStore } from "../src/store.ts";
import { vancouver } from "./helpers.ts";

const sofa = { name: "Sample Customer", phone: "(604) 555-0142", what: "Three-seat sofa and two armchairs", area: "Burnaby" };

describe("request → notification → reminder → answered", () => {
  it("stores the request and notifies the owner at once", () => {
    const store = openStore();
    const request = store.create(sofa, vancouver(6, 10));
    assert.match(request.number, /^R-\d+$/);
    const [first] = store.notifications();
    assert.equal(first?.kind, "new");
    assert.match(first?.body ?? "", /Three-seat sofa/);
    assert.deepEqual(store.historyOf(request.id).map((h) => h.kind), ["received", "notified"]);
  });

  it("reminds once after two working hours without a reply", () => {
    const store = openStore();
    const request = store.create(sofa, vancouver(6, 10));

    assert.deepEqual(store.checkReminders(vancouver(6, 11, 59)), { open: 1, reminded: 0 });
    assert.deepEqual(store.checkReminders(vancouver(6, 12)), { open: 1, reminded: 1 });
    // the scheduler comes back five minutes later: no second reminder
    assert.deepEqual(store.checkReminders(vancouver(6, 12, 5)), { open: 1, reminded: 0 });

    const kinds = store.notifications().map((n) => n.kind);
    assert.deepEqual(kinds, ["reminder", "new"]);
    assert.deepEqual(store.get(request.id)?.remindedAt, vancouver(6, 12));
  });

  it("sends nothing when somebody replied in time", () => {
    const store = openStore();
    const request = store.create(sofa, vancouver(6, 10));
    assert.equal(store.markAnswered(request.id, vancouver(6, 10, 40)), true);
    assert.deepEqual(store.checkReminders(vancouver(6, 13)), { open: 0, reminded: 0 });
    assert.equal(store.notifications().length, 1);
    assert.equal(store.markAnswered(request.id, vancouver(6, 11)), false);
  });

  it("holds a Friday evening request until Monday, not Saturday night", () => {
    const store = openStore();
    store.create(sofa, vancouver(9, 16, 30));
    assert.equal(store.checkReminders(vancouver(10, 3)).reminded, 0);
    assert.equal(store.checkReminders(vancouver(12, 10, 29)).reminded, 0);
    assert.equal(store.checkReminders(vancouver(12, 10, 30)).reminded, 1);
  });

  it("waits for the morning when the threshold is crossed at closing time", () => {
    const store = openStore();
    store.create(sofa, vancouver(6, 15));
    assert.equal(store.checkReminders(vancouver(6, 17, 5)).reminded, 0);
    assert.equal(store.checkReminders(vancouver(7, 9)).reminded, 1);
  });

  it("keeps the whole story of a request in order", () => {
    const store = openStore();
    const request = store.create(sofa, vancouver(6, 10));
    store.checkReminders(vancouver(6, 12));
    store.markAnswered(request.id, vancouver(6, 12, 20));
    assert.deepEqual(store.historyOf(request.id).map((h) => h.kind), ["received", "notified", "reminded", "answered"]);
  });
});
