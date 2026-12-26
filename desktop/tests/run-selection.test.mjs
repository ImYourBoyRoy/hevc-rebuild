// ./desktop/tests/run-selection.test.mjs
// What the next run covers: explicit selections, a selection that emptied itself, and the YouTube rule.
// Run: pnpm test:run-selection

import assert from "node:assert/strict";
import test from "node:test";
import { buildRunBatches, chooseSelection, dropFromSelection } from "../src/lib/run-selection.ts";

const source = (root, names, extra = {}) => ({ root, status: "ready", changedFiles: [], missingFiles: [], scanResult: { entries: names.map((name) => ({ path: `${root}/${name}`, size_bytes: 1 })) }, ...extra });
const plan = (over = {}) => buildRunBatches({
  sources: [source("/a", ["1", "2"]), source("/b", ["1"])], selectedPaths: [], selectionLost: false, mode: "full", activeRoot: "/a", runStates: new Map(), ...over,
}).map((batch) => [batch.source.root, batch.entries.map((entry) => entry.path)]);

test("no selection means the whole queue, except for a YouTube export, which covers the open source", () => {
  assert.deepEqual(plan(), [["/a", ["/a/1", "/a/2"]], ["/b", ["/b/1"]]]);
  assert.deepEqual(plan({ mode: "youtube" }), [["/a", ["/a/1", "/a/2"]]]);
  assert.deepEqual(plan({ mode: "youtube", selectedPaths: ["/b/1"] }), [["/b", ["/b/1"]]]);
});

test("a selection that lost its last file never widens to the whole queue", () => {
  const queue = { selectedPaths: ["/a/1", "/a/2"], selectionLost: false };
  dropFromSelection(queue, ["/a/2"]);
  assert.equal(queue.selectionLost, false);
  dropFromSelection(queue, []);
  assert.deepEqual(plan(queue), []);
  dropFromSelection(queue, []);
  assert.equal(queue.selectionLost, true, "a later clean-up does not forget it");
  chooseSelection(queue, []);
  assert.equal(plan(queue).length, 2, "the user chose the whole queue");
});

test("settled files are skipped for the same task only, and stay runnable when selected", () => {
  const runStates = new Map([["/a/1", { status: "completed", mode: "full" }], ["/a/2", { status: "completed", mode: "check" }]]);
  assert.deepEqual(plan({ runStates })[0], ["/a", ["/a/2"]]);
  assert.deepEqual(plan({ runStates, selectedPaths: ["/a/1"] }), [["/a", ["/a/1"]]]);
});

test("a file queued under two folders runs once, unready sources wait, and stale files are marked", () => {
  const shared = source("/a", ["1"]);
  assert.equal(plan({ sources: [shared, { ...shared, root: "/a/" }] }).length, 1);
  assert.deepEqual(plan({ sources: [source("/a", ["1"], { status: "scanning" })] }), []);
  const [batch] = buildRunBatches({ sources: [source("/a", ["1", "2"], { missingFiles: ["/a/1"], changedFiles: ["/a/2"] })], selectedPaths: [], selectionLost: false, mode: "full", activeRoot: null, runStates: new Map() });
  assert.deepEqual(batch.entries.map((entry) => entry.queue_stale), ["missing", "changed"]);
});
