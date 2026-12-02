"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  HOUR_MS,
  windowFor,
  isOpen,
  remainingMs,
  classifyEvents,
  resolvedAt,
} = require("../src/review-window");

const T0 = 1_700_000_000_000;

test("windowFor computes the expiry from the window length", () => {
  const w = windowFor(T0, 6);
  assert.equal(w.openedAt, T0);
  assert.equal(w.expiresAt, T0 + 6 * HOUR_MS);
});

test("windowFor rejects a non-positive window", () => {
  assert.throws(() => windowFor(T0, 0), RangeError);
  assert.throws(() => windowFor(T0, -1), RangeError);
});

test("isOpen is true inside the window and false at expiry", () => {
  const w = windowFor(T0, 6);
  assert.equal(isOpen(T0, w), true);
  assert.equal(isOpen(T0 + 3 * HOUR_MS, w), true);
  assert.equal(isOpen(w.expiresAt, w), false);
  assert.equal(isOpen(T0 - 1, w), false);
});

test("remainingMs counts down to zero and never goes negative", () => {
  const w = windowFor(T0, 6);
  assert.equal(remainingMs(T0, w), 6 * HOUR_MS);
  assert.equal(remainingMs(T0 + 2 * HOUR_MS, w), 4 * HOUR_MS);
  assert.equal(remainingMs(w.expiresAt + 1, w), 0);
});

test("classifyEvents splits timestamps on the window boundary", () => {
  const w = windowFor(T0, 6);
  const { inside, outside } = classifyEvents(
    [T0 - 5, T0 + 1, T0 + HOUR_MS, w.expiresAt, w.expiresAt + 9],
    w,
  );
  assert.deepEqual(inside, [T0 + 1, T0 + HOUR_MS]);
  assert.deepEqual(outside, [T0 - 5, w.expiresAt, w.expiresAt + 9]);
});

test("resolvedAt returns the second pass time once quorum lands", () => {
  const w = windowFor(T0, 6);
  const at = resolvedAt({
    passTimes: [T0 + HOUR_MS, T0 + 2 * HOUR_MS],
    window: w,
    nowMs: T0 + 3 * HOUR_MS,
  });
  assert.equal(at, T0 + 2 * HOUR_MS);
});

test("resolvedAt falls back to expiry, and is null while pending", () => {
  const w = windowFor(T0, 6);
  assert.equal(
    resolvedAt({ passTimes: [T0 + HOUR_MS], window: w, nowMs: T0 + 2 * HOUR_MS }),
    null,
  );
  assert.equal(
    resolvedAt({ passTimes: [], window: w, nowMs: w.expiresAt }),
    w.expiresAt,
  );
});
