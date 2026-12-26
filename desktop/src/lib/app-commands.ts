// ./desktop/src/lib/app-commands.ts
// The commands offered by the palette (Ctrl+K): pages, library and run actions, and appearances. Availability
// follows the same state as the buttons, so the palette can never do what a disabled button would refuse.
// Pure: the route passes state and callbacks. Unit-tested in node (pnpm test:command-palette).

import type { PaletteCommand } from './command-palette.ts';
import { themeOptions } from './themes.ts';
import type { Page } from './types.js';

export interface AppCommandState {
  page: Page;
  theme: string;
  desktopShell: boolean;
  workflowBusy: boolean;
  running: boolean;
  scanning: boolean;
  mutatingRun: boolean;
  canStart: boolean;
  environmentLoading: boolean;
  hasSelection: boolean;
}

export interface AppCommandActions {
  openPage(page: Page): unknown;
  focusSearch(): unknown;
  browseFolder(): unknown;
  browseFile(): unknown;
  clearSelection(): unknown;
  beginRun(): unknown;
  stopAfterCurrent(): unknown;
  confirmStopNow(): unknown;
  loadEnvironment(): unknown;
  loadReports(): unknown;
  applyTheme(theme: string): unknown;
}

const pages: { page: Page; label: string; shortcut: string; keywords?: string }[] = [
  { page: "library", label: "Library", shortcut: "Alt+1", keywords: "home queue sources posters" },
  { page: "run", label: "Run", shortcut: "Alt+2", keywords: "rebuild encode integrity test check" },
  { page: "youtube", label: "YouTube", shortcut: "Alt+3", keywords: "upload export" },
  { page: "metadata", label: "Organize titles", shortcut: "Alt+M", keywords: "metadata rename match poster" },
  { page: "settings", label: "Settings", shortcut: "Alt+4", keywords: "preferences tools providers" },
  { page: "reports", label: "Reports", shortcut: "Alt+5", keywords: "history errors logs" },
  { page: "help", label: "Help", shortcut: "F8", keywords: "commands documentation cli mcp" },
];

export function buildAppCommands(state: AppCommandState, actions: AppCommandActions): PaletteCommand[] {
  return [
    { id: "add-folder", label: "Add folder", group: "Library", keywords: "open scan source", disabled: !state.desktopShell || state.workflowBusy, run: actions.browseFolder },
    { id: "add-files", label: "Add files", group: "Library", keywords: "open scan source", disabled: !state.desktopShell || state.workflowBusy, run: actions.browseFile },
    { id: "find", label: "Find in library", group: "Library", shortcut: "Ctrl+F", keywords: "search filter", run: actions.focusSearch },
    { id: "clear-selection", label: "Clear selection", group: "Library", disabled: !state.hasSelection || state.workflowBusy, run: actions.clearSelection },
    { id: "start", label: "Start this run", group: "Run", shortcut: "Ctrl+Enter", keywords: "rebuild encode begin", disabled: !state.canStart, run: actions.beginRun },
    { id: "stop-after", label: "Stop after this file", group: "Run", shortcut: "Alt+S", disabled: !state.running && !state.scanning, run: actions.stopAfterCurrent },
    { id: "stop-now", label: "Stop now…", group: "Run", shortcut: "Alt+Shift+S", keywords: "abort cancel", disabled: !state.mutatingRun, run: actions.confirmStopNow },
    ...pages.map((item): PaletteCommand => ({ id: `page-${item.page}`, label: item.label, group: "Go to", shortcut: item.shortcut, keywords: item.keywords, disabled: state.page === item.page, run: () => actions.openPage(item.page) })),
    { id: "refresh-tools", label: "Check media tools again", group: "Tools", keywords: "refresh environment ffmpeg engine", disabled: state.environmentLoading, run: actions.loadEnvironment },
    { id: "refresh-reports", label: "Refresh run history", group: "Tools", keywords: "reports", run: actions.loadReports },
    ...themeOptions.map((option): PaletteCommand => ({ id: `theme-${option.value}`, label: `${option.label} appearance`, group: "Appearance", keywords: "theme color dark light", disabled: state.theme === option.value, run: () => actions.applyTheme(option.value) })),
  ];
}
