// ./desktop/tests/command-palette.test.mjs
// Matching, ranking and keyboard movement of the command palette. Run: pnpm test:command-palette

import assert from "node:assert/strict";
import test from "node:test";
import { buildAppCommands } from "../src/lib/app-commands.ts";
import { matchCommands, stepCommand } from "../src/lib/command-palette.ts";

const command = (label, extra = {}) => ({ id: label, label, group: "Go to", run: () => {}, ...extra });
const list = [command("Open Reports"), command("Reports"), command("Appearance: Dark", { group: "Appearance", keywords: "theme" }), command("Amélie")];
const labels = (query) => matchCommands(list, query).map((item) => item.label);

test("every word must match somewhere, label starts rank first, accents and case are ignored", () => {
  assert.deepEqual(labels("reports"), ["Reports", "Open Reports"]);
  assert.deepEqual(labels("theme dark"), ["Appearance: Dark"]);
  assert.deepEqual(labels("AMELIE"), ["Amélie"]);
  assert.deepEqual(labels("reports dark"), []);
  assert.equal(labels("  ").length, 4);
  assert.equal(matchCommands(list, "", 2).length, 2);
});

test("arrow keys skip disabled commands and wrap", () => {
  const items = [command("a"), command("b", { disabled: true }), command("c")];
  assert.equal(stepCommand(items, 0, 1), 2);
  assert.equal(stepCommand(items, 2, 1), 0);
  assert.equal(stepCommand(items, 0, -1), 2);
  assert.equal(stepCommand(items, -1, 1), 0);
  assert.equal(stepCommand([command("x", { disabled: true })], 0, 1), -1);
  assert.equal(stepCommand([], -1, 1), -1);
});

test("the app's commands have unique ids and follow the same limits as the buttons", () => {
  const idle = { page: "library", theme: "dark", desktopShell: true, workflowBusy: false, running: false, scanning: false, mutatingRun: false, canStart: false, environmentLoading: false, hasSelection: false };
  const calls = [];
  const actions = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]) });
  const enabled = (state) => new Set(buildAppCommands({ ...idle, ...state }, actions).filter((item) => !item.disabled).map((item) => item.id));
  const all = buildAppCommands(idle, actions);
  assert.equal(new Set(all.map((item) => item.id)).size, all.length);
  assert.ok(enabled({}).has("add-folder"));
  for (const id of ["start", "stop-after", "stop-now", "clear-selection", "page-library", "theme-dark"]) assert.ok(!enabled({}).has(id), id);
  const busy = enabled({ workflowBusy: true, running: true, mutatingRun: true });
  assert.ok(!busy.has("add-folder") && busy.has("stop-after") && busy.has("stop-now"));
  all.find((item) => item.id === "page-settings").run();
  all.find((item) => item.id === "theme-oled").run();
  assert.deepEqual(calls, [["openPage", "settings"], ["applyTheme", "oled"]]);
});
