// ./desktop/tests/space-history.test.mjs
// Size totals and the forecast from saved reports. Run: pnpm test:space-history

import assert from "node:assert/strict";
import test from "node:test";
import { rebuiltRows, sizeForecast, spaceTotals } from "../src/lib/space-history.ts";

const row = (input, before, after, extra = {}) => ({ input, status: "OK", message: "", input_bytes: String(before), output_bytes: String(after), ...extra });
const report = (created, rows) => ({ csv_path: `/r/${created}.csv`, log_path: null, created, counts: {}, rows });

test("each file counts once, with its latest rebuild, whatever order the reports come in", () => {
  const rows = rebuiltRows([report(1, [row("/a", 100, 90)]), report(5, [row("/a", 100, 40), row("/b", 50, 20)])]);
  assert.deepEqual(spaceTotals(rows), { files: 2, before: 150, after: 60 });
});

test("upload copies, tests, failures and rows without sizes are left out", () => {
  const rows = rebuiltRows([report(1, [
    row("/yt", 100, 300, { upload_resolution: "4k" }), row("/opt", 100, 50, { optimize_action: "copy" }), row("/test", 100, 1, { status: "TEST_OK" }),
    row("/bad", 100, 10, { status: "FAILED" }), row("/none", 100, 0), { input: "/old", status: "OK", message: "" },
  ])]);
  assert.deepEqual(rows, []);
});

test("the forecast is the middle half of past results, and stays silent with little history", () => {
  const history = [20, 40, 50, 60, 90].map((after, index) => row(`/f${index}`, 100, after));
  assert.deepEqual(sizeForecast(history, 1000), { basis: 5, low: 400, likely: 500, high: 600 });
  assert.equal(sizeForecast(history.slice(1), 1000), null);
  assert.equal(sizeForecast(history, 0), null);
});
