import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { vancouver } from "./helpers.ts";
import { addWorkingMinutes, isWorkingTime, nextWorkingMorning, workingMinutesBetween } from "../src/working-hours.ts";


describe("working hours", () => {
  it("is open on weekdays from 9 to 17 and closed otherwise", () => {
    assert.equal(isWorkingTime(vancouver(6, 9)), true);
    assert.equal(isWorkingTime(vancouver(6, 16, 59)), true);
    assert.equal(isWorkingTime(vancouver(6, 17)), false);
    assert.equal(isWorkingTime(vancouver(6, 8, 59)), false);
    assert.equal(isWorkingTime(vancouver(10, 11)), false); // Saturday
  });

  it("does not count nights and weekends", () => {
    assert.equal(workingMinutesBetween(vancouver(6, 10), vancouver(6, 11, 30)), 90);
    assert.equal(workingMinutesBetween(vancouver(6, 16, 30), vancouver(7, 9, 30)), 60);
    // Friday 16:30 to Monday 10:00: half an hour on Friday, an hour on Monday
    assert.equal(workingMinutesBetween(vancouver(9, 16, 30), vancouver(12, 10)), 90);
    assert.equal(workingMinutesBetween(vancouver(10, 10), vancouver(11, 18)), 0);
  });

  it("finds the next opening, over a weekend too", () => {
    assert.deepEqual(nextWorkingMorning(vancouver(6, 14)), vancouver(7, 9));
    assert.deepEqual(nextWorkingMorning(vancouver(9, 18)), vancouver(12, 9));
  });

  it("adds working minutes across a closed evening", () => {
    assert.deepEqual(addWorkingMinutes(vancouver(6, 10), 120), vancouver(6, 12));
    assert.deepEqual(addWorkingMinutes(vancouver(6, 16), 120), vancouver(7, 10));
  });
});
