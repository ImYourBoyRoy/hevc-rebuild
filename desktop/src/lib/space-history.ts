// ./desktop/src/lib/space-history.ts
// What finished rebuilds did to file sizes, read from the saved reports, and what the next run is likely
// to do. The forecast uses only this user's own results and says nothing until there are enough of them.
// Pure functions, unit-tested in node (pnpm test:space-history).

import type { ReportRow, RunReport } from './types.js';

export interface SpaceTotals { files: number; before: number; after: number }
export interface SizeForecast { basis: number; low: number; likely: number; high: number }

/** Fewer results than this say more about those films than about the next one. */
const MIN_BASIS = 5;
const MAX_BASIS = 200;

function size(value: string | undefined): number {
  const number = Number(value);
  return value && Number.isFinite(number) && number > 0 ? number : 0;
}

/** A finished in-place or separate rebuild. Upload copies, tests and metadata copies do not count. */
function isRebuild(row: ReportRow): boolean {
  return row.status?.trim().toUpperCase() === "OK"
    && !row.upload_resolution && !row.upload_video_bitrate_kbps && !row.optimize_action
    && size(row.input_bytes) > 0 && size(row.output_bytes) > 0;
}

/** The latest rebuild of each file, newest first. */
export function rebuiltRows(reports: readonly RunReport[]): ReportRow[] {
  const seen = new Set<string>();
  const rows: ReportRow[] = [];
  for (const report of [...reports].sort((left, right) => right.created - left.created)) {
    for (const row of [...report.rows].reverse()) {
      if (!row.input || seen.has(row.input) || !isRebuild(row)) continue;
      seen.add(row.input);
      rows.push(row);
    }
  }
  return rows;
}

export function spaceTotals(rows: readonly ReportRow[]): SpaceTotals {
  return rows.reduce<SpaceTotals>((total, row) => ({
    files: total.files + 1, before: total.before + size(row.input_bytes), after: total.after + size(row.output_bytes),
  }), { files: 0, before: 0, after: 0 });
}

function quantile(sorted: number[], position: number): number {
  const index = (sorted.length - 1) * position;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return sorted[low] + (sorted[high] - sorted[low]) * (index - low);
}

/** The middle half of past results applied to the next run; null when there is too little history. */
export function sizeForecast(rows: readonly ReportRow[], inputBytes: number): SizeForecast | null {
  if (!(inputBytes > 0)) return null;
  const ratios = rows.slice(0, MAX_BASIS).map((row) => size(row.output_bytes) / size(row.input_bytes)).sort((left, right) => left - right);
  if (ratios.length < MIN_BASIS) return null;
  return {
    basis: ratios.length,
    low: Math.round(inputBytes * quantile(ratios, 0.25)),
    likely: Math.round(inputBytes * quantile(ratios, 0.5)),
    high: Math.round(inputBytes * quantile(ratios, 0.75)),
  };
}
