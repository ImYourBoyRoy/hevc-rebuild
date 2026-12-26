// ./desktop/src/lib/run-selection.ts
// What the next run covers. An empty selection means "the whole queue", so a selection that was
// emptied by something other than the user (a removed file, a refresh, a skip) must never widen the
// run silently: it is remembered and blocks the start until the user chooses again.
// Pure functions, unit-tested in node (pnpm test:run-selection).

import type { MediaEntry, MediaQueueRunState, MediaQueueSource, RunMode } from './types.js';
import { queuePathKey } from './queue-paths.ts';

export interface SelectionState { selectedPaths: string[]; selectionLost: boolean }
export interface RunBatch { source: MediaQueueSource; entries: MediaEntry[] }

/** The user picked these files (or cleared the selection, which means the whole queue). */
export function chooseSelection(queue: SelectionState, paths: string[]) {
  queue.selectedPaths = paths;
  queue.selectionLost = false;
}

/** Files left the selection for another reason. Losing the last one is remembered. */
export function dropFromSelection(queue: SelectionState, remaining: string[]) {
  if (queue.selectedPaths.length && !remaining.length) queue.selectionLost = true;
  queue.selectedPaths = remaining;
}

const SETTLED = new Set(["completed", "failed", "skipped", "interrupted", "needs_review"]);

export interface RunBatchInput {
  sources: MediaQueueSource[];
  selectedPaths: string[];
  selectionLost: boolean;
  mode: RunMode;
  activeRoot: string | null;
  runStates: Map<string, MediaQueueRunState>;
}

/** The files of the next run, by source. YouTube export covers the open source unless files are selected. */
export function buildRunBatches(input: RunBatchInput): RunBatch[] {
  const selected = new Set(input.selectedPaths);
  if (!selected.size && input.selectionLost) return [];
  const seenPaths = new Set<string>();
  return input.sources.flatMap((source): RunBatch[] => {
    if (source.status !== "ready" || !source.scanResult) return [];
    if (!selected.size && input.mode === "youtube" && source.root !== input.activeRoot) return [];
    const missing = new Set(source.missingFiles);
    const changed = new Set(source.changedFiles);
    const entries = source.scanResult.entries
      .filter((entry) => {
        const key = queuePathKey(entry.path);
        if (seenPaths.has(key)) return false;
        seenPaths.add(key);
        if (selected.size) return selected.has(entry.path);
        const state = input.runStates.get(key);
        return !(state?.mode === input.mode && SETTLED.has(state.status));
      })
      .map((entry) => ({
        ...entry,
        queue_stale: missing.has(entry.path) ? "missing" as const : changed.has(entry.path) ? "changed" as const : undefined,
      }));
    return entries.length ? [{ source, entries }] : [];
  });
}
