import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { advanceWorking, now, seed } from "../src/demo.ts";
import { openStore } from "../src/store.ts";
import { workingMinutesBetween } from "../src/working-hours.ts";

describe("the demo clock", () => {
  it("starts with one answered, one reminded and one fresh request", () => {
    const store = openStore();
    seed(store);
    const [fresh, reminded, answered] = store.list();
    assert.equal(fresh?.remindedAt, null);
    assert.ok(reminded?.remindedAt && !reminded.answeredAt);
    assert.ok(answered?.answeredAt && !answered.remindedAt);
  });

  it("stamps a reminder when it was due, not when the clock stopped", () => {
    const store = openStore();
    seed(store);
    advanceWorking(store, 480);
    for (const request of store.list().filter((r) => !r.answeredAt)) {
      assert.ok(request.remindedAt);
      const waited = workingMinutesBetween(request.createdAt, request.remindedAt);
      assert.ok(waited >= 120 && waited <= 125, `waited ${waited}`);
    }
    assert.ok(now(store) > new Date(0));
  });

  it("starts numbering again after a reset", () => {
    const store = openStore();
    seed(store);
    seed(store);
    assert.deepEqual(store.list().map((r) => r.number), ["R-103", "R-102", "R-101"]);
  });
});
