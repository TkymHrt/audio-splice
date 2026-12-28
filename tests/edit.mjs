import { test } from "node:test";
import assert from "node:assert/strict";
import {
  move,
  split,
  cut,
  duration,
  locate,
  history,
  viewport,
  time,
} from "../src/edit.ts";

const a = { source: 0, start: 12, end: 40 };
const b = { source: 1, start: 0, end: 15 };
const c = { source: 0, start: 51, end: 96 };
const d = { source: 2, start: 14, end: 49 };

test("moves separated clips together in playback order, both ways", () => {
  assert.deepEqual(move([a, b, c, d], [2, 0], 4), {
    clips: [b, d, a, c],
    indices: [2, 3],
  });
  assert.deepEqual(move([b, d, a, c], [2, 3], 0).clips, [a, c, b, d]);
});
test("split keeps every frame exactly once, cut drops only the selected interval", () => {
  const halves = split(a, 28);
  assert.equal(duration(halves), 28);
  assert.deepEqual(locate(halves, 16), { index: 1, frame: 28 });
  assert.deepEqual(split(a, 12), [a]);
  assert.deepEqual(cut(a, { source: 0, start: 20, end: 30 }), [
    { ...a, end: 20 },
    { ...a, start: 30 },
  ]);
  assert.deepEqual(cut(a, a), []);
  assert.deepEqual(cut(c, a), [c]);
  assert.deepEqual(cut(b, a), [b]);
});
test("undo restores selected clips, a new edit discards redo", () => {
  const h = history();
  const start = { clips: [a, b, c], indices: [0, 2] },
    next = { clips: [b], indices: [] };
  h.push(start);
  assert.deepEqual(h.step(next, false), start);
  assert.deepEqual(h.step(start, true), next);
  h.step(next, false);
  h.push(start);
  assert.equal(h.step(next, true), undefined);
});
test("zoom stays inside the recording and time rounds at a minute", () => {
  assert.deepEqual(viewport(c, 80, 100), c);
  assert.deepEqual(viewport({ ...c, end: 500 }, 500, 80), {
    ...c,
    start: 420,
    end: 500,
  });
  assert.equal(time(60 * 48000 - 1), "01:00.000");
});
