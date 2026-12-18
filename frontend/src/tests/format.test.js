// TODO: implement
// Step 10: run from the repo root with:  node --test frontend/src/tests/format.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatPair, formatPercent, formatMeters, samePair, bitsToPair,
} from "../lib/format.js";

const lines = [
  { line: "1", code: "000" },
  { line: "5B", code: "100" },
];

test("formatPair", () => {
  assert.equal(formatPair(["1", "5B"]), "1 + 5B");
  assert.equal(formatPair(null), "—");
});

test("formatPercent", () => {
  assert.equal(formatPercent(0.912), "91.2%");
});

test("formatMeters", () => {
  assert.equal(formatMeters(384), "384 m");
  assert.equal(formatMeters(2183), "2.18 km");
});

test("samePair ignores order", () => {
  assert.ok(samePair(["1", "5B"], ["5B", "1"]));
  assert.ok(!samePair(["1", "5B"], ["2", "5B"]));
});

test("bitsToPair reads right 3 digits as the first line", () => {
  assert.deepEqual(bitsToPair("100000", lines), ["1", "5B"]);
  assert.deepEqual(bitsToPair("000100", lines), ["5B", "1"]);
  assert.equal(bitsToPair("111", lines), null);
});
