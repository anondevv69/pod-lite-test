"use strict";

/**
 * review-window — tiny helpers for reasoning about fixed-length
 * review windows, the shape Proof of Dev gives every counted push:
 * a push opens a window, attestations land inside it, and at expiry
 * the window resolves one way or the other.
 *
 * Pure functions over millisecond timestamps; no I/O, no state.
 */

const HOUR_MS = 3_600_000;

/** Build the window that opens at `openedAtMs` and lasts `windowHours`. */
function windowFor(openedAtMs, windowHours) {
  if (!Number.isFinite(openedAtMs)) {
    throw new TypeError("openedAtMs must be a finite timestamp");
  }
  if (!Number.isFinite(windowHours) || windowHours <= 0) {
    throw new RangeError("windowHours must be a positive number");
  }
  return {
    openedAt: openedAtMs,
    expiresAt: openedAtMs + windowHours * HOUR_MS,
    windowHours,
  };
}

/** True while `nowMs` is inside the window (expiry instant excluded). */
function isOpen(nowMs, window) {
  return nowMs >= window.openedAt && nowMs < window.expiresAt;
}

/** Milliseconds left in the window at `nowMs`; 0 once expired. */
function remainingMs(nowMs, window) {
  if (nowMs < window.openedAt) return window.expiresAt - window.openedAt;
  return Math.max(0, window.expiresAt - nowMs);
}

/**
 * Split a list of event timestamps into those inside the window and
 * those outside it. Order is preserved within each bucket.
 */
function classifyEvents(timestamps, window) {
  const inside = [];
  const outside = [];
  for (const ts of timestamps) {
    (isOpen(ts, window) ? inside : outside).push(ts);
  }
  return { inside, outside };
}

/**
 * The earliest moment a verdict can be final: either the moment the
 * second independent pass lands (quorum) or the window expiry,
 * whichever the caller reaches first. Returns null while neither
 * has happened.
 */
function resolvedAt({ passTimes = [], window, nowMs }) {
  const sorted = [...passTimes].sort((a, b) => a - b);
  if (sorted.length >= 2 && sorted[1] <= nowMs) {
    return Math.max(sorted[1], window.openedAt);
  }
  if (nowMs >= window.expiresAt) return window.expiresAt;
  return null;
}

module.exports = { HOUR_MS, windowFor, isOpen, remainingMs, classifyEvents, resolvedAt };
