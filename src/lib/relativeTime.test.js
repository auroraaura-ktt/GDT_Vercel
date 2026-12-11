import test from "node:test";
import assert from "node:assert/strict";
import { formatRelativeTime } from "./relativeTime.js";

const now = Date.UTC(2026, 11, 11);
const day = 24 * 60 * 60 * 1000;

test("formats post timestamps using readable relative units", () => {
  assert.equal(formatRelativeTime(now - 7 * day, now), "1 week ago");
  assert.equal(formatRelativeTime(now - 30 * day, now), "1 month ago");
  assert.equal(formatRelativeTime(now - 360 * day, now), "1 year ago");
  assert.equal(formatRelativeTime(now - 720 * day, now), "2 years ago");
});

test("keeps recent posts in minutes and hours", () => {
  assert.equal(formatRelativeTime(now - 5 * 60 * 1000, now), "5 minutes ago");
  assert.equal(formatRelativeTime(now - 60 * 60 * 1000, now), "1 hour ago");
});
