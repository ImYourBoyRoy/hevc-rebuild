// ./desktop/tests/library-organize.test.mjs
// Library filters with counts, sort orders and paging by card. Run: pnpm test:library-organize

import assert from "node:assert/strict";
import test from "node:test";
import { libraryFilterCounts, libraryItems, matchesLibraryFilter, pageWindow } from "../src/lib/library-organize.ts";

const entry = (path, codec, extra = {}) => ({ path, name: path.split("/").at(-1), size_bytes: 1, status: "Ready", error: null, profile: codec ? { video: { codec }, hdr: { hdr10: false } } : null, ...extra });
const states = { "/done.mkv": { status: "completed", mode: "full" }, "/checked.mkv": { status: "completed", mode: "check" }, "/failed.mkv": { status: "failed", mode: "full" } };
const stateFor = (path) => states[path];

test("filters tell work left from work done, and a check does not count as finished", () => {
  const entries = [
    entry("/done.mkv", "h264"), entry("/checked.mkv", "h264"), entry("/failed.mkv", "vc1"), entry("/new.mkv", "HEVC"),
    entry("/hdr.mkv", "hevc", { profile: { video: { codec: "hevc" }, hdr: { hdr10: true } } }), entry("/broken.mkv", null, { error: "bad", status: "Analysis failed" }),
  ];
  assert.deepEqual(libraryFilterCounts(entries, stateFor), { all: 6, rebuild: 2, hevc: 2, hdr: 1, attention: 2, done: 1 });
  assert.equal(matchesLibraryFilter(entry("/x", null), undefined, "rebuild"), false, "an unread file is not called ready to rebuild");
});

test("a series is one item with the size and the worst status of its episodes", () => {
  const entries = [entry("/film10.mkv", "h264", { size_bytes: 5 }), entry("/s/e1.mkv", "h264", { size_bytes: 4 }), entry("/s/e2.mkv", "h264", { size_bytes: 4, error: "bad" }), entry("/film2.mkv", "h264", { size_bytes: 9 })];
  const groups = [{ root: "/s", folderName: "Show", seasons: [], episodePaths: ["/s/e1.mkv", "/s/e2.mkv"] }];
  const names = (sort) => libraryItems(entries, groups, sort, stateFor).map((item) => item.name);
  assert.deepEqual(names("queue"), ["Show", "film10.mkv", "film2.mkv"]);
  assert.deepEqual(names("name"), ["film2.mkv", "film10.mkv", "Show"]);
  assert.deepEqual(names("size"), ["film2.mkv", "Show", "film10.mkv"]);
  assert.equal(names("status")[0], "Show");
});

test("pages stay inside the list and an empty list has one empty page", () => {
  assert.deepEqual(pageWindow(120, 3, 50), { page: 3, pages: 3, first: 101, last: 120 });
  assert.deepEqual(pageWindow(120, 9, 50).page, 3);
  assert.deepEqual(pageWindow(0, 1, 50), { page: 1, pages: 1, first: 0, last: 0 });
});
