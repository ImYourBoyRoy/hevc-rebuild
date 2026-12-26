// ./desktop/src/lib/library-organize.ts
// Filter, sort and page the Library by card. A series is one card however many episodes it holds, so
// pages count cards; slicing files first would repeat a series on several pages.
// Pure functions, unit-tested in node (pnpm test:library-organize).

import type { MediaEntry, MediaQueueRunState } from './types.js';
import type { LibrarySeriesGroup } from './library-browse.js';
import { queuePathKey } from './queue-paths.ts';

export type LibraryFilter = "all" | "rebuild" | "hevc" | "hdr" | "attention" | "done";
export type LibrarySort = "queue" | "name" | "size" | "status";

export const libraryFilters: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "rebuild", label: "To rebuild" },
  { value: "hevc", label: "Already HEVC" },
  { value: "hdr", label: "HDR" },
  { value: "attention", label: "Needs attention" },
  { value: "done", label: "Finished" },
];

export const librarySorts: { value: LibrarySort; label: string }[] = [
  { value: "queue", label: "Queue order" },
  { value: "name", label: "Name" },
  { value: "size", label: "Largest first" },
  { value: "status", label: "Needs attention first" },
];

const FINISHED = new Set(["completed", "renamed"]);
const TROUBLED = new Set(["failed", "interrupted", "needs_review"]);

/** Finished here means a rebuild, metadata copy or export succeeded; a check or test leaves the work to do. */
function isDone(state: MediaQueueRunState | undefined): boolean {
  return Boolean(state && state.status === "completed" && ["full", "metadata", "youtube"].includes(state.mode ?? ""));
}

function isHevc(entry: MediaEntry): boolean {
  return ["hevc", "h265"].includes((entry.profile?.video.codec ?? "").toLowerCase());
}

function needsAttention(entry: MediaEntry, state: MediaQueueRunState | undefined): boolean {
  return Boolean(entry.error || entry.queue_stale || entry.status === "Analysis failed" || entry.status === "Tools required"
    || (state && TROUBLED.has(state.status)));
}

export function matchesLibraryFilter(entry: MediaEntry, state: MediaQueueRunState | undefined, filter: LibraryFilter): boolean {
  switch (filter) {
    case "rebuild": return Boolean(entry.profile) && !isHevc(entry) && !isDone(state);
    case "hevc": return isHevc(entry);
    case "hdr": {
      const hdr = entry.profile?.hdr;
      return Boolean(hdr && (hdr.hdr10 || hdr.hdr10plus || hdr.hlg || hdr.dolby_vision));
    }
    case "attention": return needsAttention(entry, state);
    case "done": return isDone(state);
    default: return true;
  }
}

export function libraryFilterCounts(entries: MediaEntry[], stateFor: (path: string) => MediaQueueRunState | undefined): Record<LibraryFilter, number> {
  const counts: Record<LibraryFilter, number> = { all: 0, rebuild: 0, hevc: 0, hdr: 0, attention: 0, done: 0 };
  for (const entry of entries) {
    const state = stateFor(entry.path);
    for (const { value } of libraryFilters) if (matchesLibraryFilter(entry, state, value)) counts[value] += 1;
  }
  return counts;
}

export type LibraryItem =
  | { kind: "series"; group: LibrarySeriesGroup; name: string; bytes: number; rank: number }
  | { kind: "media"; entry: MediaEntry; name: string; bytes: number; rank: number };

function statusRank(entry: MediaEntry, state: MediaQueueRunState | undefined): number {
  if (needsAttention(entry, state)) return 0;
  if (state && FINISHED.has(state.status)) return 2;
  return 1;
}

/** One item per card at the Library root: every series first, then the films, unless a sort mixes them. */
export function libraryItems(
  entries: MediaEntry[],
  groups: LibrarySeriesGroup[],
  sort: LibrarySort,
  stateFor: (path: string) => MediaQueueRunState | undefined,
): LibraryItem[] {
  const byPath = new Map(entries.map((entry) => [queuePathKey(entry.path), entry]));
  const grouped = new Set<string>();
  const items: LibraryItem[] = groups.map((group) => {
    let bytes = 0;
    let rank = 2;
    for (const path of group.episodePaths) {
      const key = queuePathKey(path);
      grouped.add(key);
      const entry = byPath.get(key);
      if (!entry) continue;
      bytes += entry.size_bytes || 0;
      rank = Math.min(rank, statusRank(entry, stateFor(entry.path)));
    }
    return { kind: "series", group, name: group.folderName, bytes, rank };
  });
  for (const entry of entries) {
    if (grouped.has(queuePathKey(entry.path))) continue;
    items.push({ kind: "media", entry, name: entry.name, bytes: entry.size_bytes || 0, rank: statusRank(entry, stateFor(entry.path)) });
  }
  const byName = (left: LibraryItem, right: LibraryItem) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" });
  if (sort === "name") return items.sort(byName);
  if (sort === "size") return items.sort((left, right) => right.bytes - left.bytes || byName(left, right));
  if (sort === "status") return items.sort((left, right) => left.rank - right.rank);
  return items;
}

export interface PageWindow { page: number; pages: number; first: number; last: number }

export function pageWindow(total: number, page: number, size: number): PageWindow {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  return { page: current, pages, first: total ? (current - 1) * size + 1 : 0, last: Math.min(current * size, total) };
}
