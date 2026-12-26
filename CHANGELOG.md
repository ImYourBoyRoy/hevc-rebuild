# Changelog

All notable changes to HEVC Rebuild Studio. The newest version is first.

## 1.6.1

The first published 1.6 release. It contains everything listed under 1.6.0, which was tagged but never published because its Linux package failed to build.

### Fixed
- **Linux AppImage updates from inside the app.** Every earlier AppImage was published with a signature that did not match the file, so **Install & restart** refused it. The published file is now the one that is signed.
- Linux packages build again with Tauri CLI 2.13, which stores its packaging tools in a different folder.

### Security
- A release is now checked by validating every updater signature against the file it belongs to and the key built into the app, not only by checking that a signature is present.

## 1.6.0

Tagged, not published; see 1.6.1.

### Added
- **Search commands (Ctrl+K).** Find any page, action or appearance by name and run it from the keyboard.
- **Library filters and sorting.** Show only what is to rebuild, already HEVC, HDR, in need of attention or finished; sort by name, size or status; Ctrl+F jumps to the search field. These change what is shown, never what is queued.
- **Space saved.** Reports show how much smaller your rebuilt files are, and the output review estimates the size of a rebuild from your own past results once there are at least five.
- **The computer stays awake while a job runs.** Linux, Windows and macOS each use their own mechanism, and it ends with the app.
- **A job is visible outside the window.** Progress on the taskbar or dock icon, a request for attention when a job ends in the background, and a question before the window closes on a running job.
- A status bar with the engine state, the queue, the selection and the version.

### Changed
- **The window is laid out as a desktop application.** A toolbar, a compact sidebar, a status bar and an action bar that stays in place replace the web-style breadcrumbs, page footer, headline labels and oversized cards. Text, controls and spacing share one desktop-sized scale.
- **All eight themes were reworked.** Light and Dark use quiet, grained materials instead of drifting colour blobs; Cinema has smooth velvet and no longer hides page titles while it starts; every theme draws its own check boxes, fields and dialogs.

### Fixed
- **Stop now** no longer lets the current file finish and replace the original when it arrives between two stages, between two sources, or while the engine is still starting.
- Review and rename dialogs opened from the Library appeared in the top left corner of the window with no padding, and hid the Animated check box.
- On Linux, an encoder no longer keeps running for hours after the app that started it was closed or crashed.
- An organizer rename that fails part-way returns every file of the group to its own name, and names any file it could not restore.
- A file rebuilt to `.mkv` from another container is recognised as already done when its original is in the backup folder.
- Outputs rejected by validation (`.error.mkv` with a log) are never offered as new work.
- HDR10+ data is matched to the right video when a file has more than one, and a failed YouTube HDR10+ export can no longer block the next one.
- The selection, unsaved encode settings and results are kept when a source is reopened or another client is running jobs; the next start is blocked with an explanation when a selection was emptied.
- A slow title lookup can no longer be applied to a film you have already left.
- Ordinary rebuilds in Reports are no longer labelled "YouTube size".
- Light, Dark, OLED and DOS no longer redraw the window while nothing is happening; a pulsing status dot kept the processor busy for as long as the app was open.
- DOS and Breach: unreadable hover and key-cap text, and a hard-edged band across the work area.

### Security
- Updated `serde_json`, `vite` and related packages; `cargo audit` and `pnpm audit` report no known vulnerabilities.

### Updated
- Tauri 2.13.1, tokio 1.55, rmcp 3.17, zip 9.10, Svelte 5.63, SvelteKit 3.7, Vite 8.4, `@lucide/svelte` 1.96, pnpm 12.30.1 and Node 26.15.1 (LTS). The primary TypeScript stays on 6.0.3.

## 1.5.1

### Fixed
- Linux `.deb` upgrades preserve the desktop launcher on every Debian-based distribution and desktop environment (reported on Linux Mint XFCE): the removal hook no longer deletes the newly installed launcher during an upgrade, and the install hook restores it when upgrading from 1.5.0 or earlier.

### Security
- Update the transitive `cookie` crate to 0.18.3, which fixes RUSTSEC-2026-0594 (repeating private-cookie nonces in forked processes). It reaches the application only through Tauri's desktop runtime; the headless server does not link it.

### Updated
- Refresh the Rust and frontend dependency locks, including Tauri 2.12.7 and its current v2 plugins. The application TypeScript compiler remains on 6.0.3 and is now constrained below 7 (`>=6.0.3 <7`); TypeScript 7 is used only by the optional `--tsgo` type-check lane.
- Update the remaining dependencies to their latest compatible releases: Svelte 5.59.2, `@sveltejs/vite-plugin-svelte` 7.3.2, `@lucide/svelte` 1.80.0, `getrandom` 0.4, `sysinfo` 0.40 (its `System::new` is now fallible; the Windows and macOS resource monitor retries on the next sample and logs the first failure instead of leaving the memory guard silently off), and current patch releases of the Rust crates (including `wry`, `hyper`, `rmcp` and `zip`).
- Build tooling: pnpm 12.23.0, Node 26 (current LTS) for `.nvmrc` and CI, and refreshed GitHub Actions pins (`pnpm/action-setup`, `rust-cache`, `rust-toolchain`). Rust 1.100.0 and Tauri 2.12.7 were already current.

## 1.5.0

### Security (headless server)
- Found by an independent review and fixed: tool-path arguments can no longer make a `--read-only` or `--root` server run a
  program of its choosing; paths nested anywhere inside a command's arguments are checked against `--root`; dangling
  symlinks are refused; the login token no longer travels in a cookie (cookies are shared across ports); a token file other
  users can read is refused; the token is removed from the server's environment after start; open event streams and
  replayed runs are capped; the page policy lists every artwork host the app downloads from. `rmcp` updated to 3.11.0.

### Added
- **Headless server mode.** `hevc-rebuild-studio serve` runs the app without a desktop and shows the same GUI in a
  web browser, on the same jobs. Token sign-in (a login link, or a bearer token), `--read-only`, `--root` to keep the
  folder chooser and media paths inside chosen folders, a server-side file and folder chooser, live events, and the
  browser's right-click menu. The login link keeps the token in the URL fragment, so the browser never sends it to the
  server; the page holds it for that tab only and uses a bearer header (no cookies). Listening beyond the local computer needs `--allow-remote` and `--allowed-host`, and
  HTTPS comes from a reverse proxy. See `docs/maintainer/SERVE_MODE.md`.
- **MCP over HTTP.** A running server offers the whole MCP tool set at `/mcp` with the same token. A job an agent starts
  appears live in every open browser tab, and only one run, scan or setup job is active at a time across both.
- **Self-describing MCP.** New tools `explain_settings` (what CRF, presets, tune, HDR and the other settings mean, with a
  rough size guide) and `app_guide` (workflow, run modes, safety rules, headless notes), and fuller server instructions.
  They read the same file as the app's Help, so they cannot disagree with it.
- **A build with no GUI libraries.** `cargo build --no-default-features` builds the server, CLI and MCP with no window and
  no webkit or GTK. `tools/package-headless.sh` makes a tarball that finds its GUI files by itself.
- **Setup without a desktop.** The setup plan reports a privilege route (`root`, `sudo-n`, or none with the exact fix); the
  API never accepts a password. An elevated server on Windows counts as root.
- **One-pass tool setup.** One administrator prompt installs missing tools and updates packages, then the HDR10+ helper;
  updates are checked at launch and every six hours, and password-free updates can run automatically (off by default).
- **Unattended library batches** over MCP (`plan_library_batch`, `start_planned_batch`) with a storage forecast and a
  protected free-space floor; a picture quality check (SSIM) before any original is replaced; originals kept in a hidden
  `.hevc-rebuild-originals` folder.
- **Eight themes.** Latest-outcome-only failure lists.
- **Plain-language settings help** beside CRF, presets, tune, 10-bit, HDR10+, Dolby Vision, tracks, copy verification, the
  quality check and the YouTube options, a rough CRF size guide, and Help sections for headless use and safety.

### Changed
- The short test now encodes at the run's CRF (21 by default) instead of a fixed 30, so it previews the real result.
- The default CRF is 21 everywhere (the engine and planner had drifted to 22).
- The build is smaller: the library crate is `rlib` only and dev builds keep line tables only. A clean debug build went
  from 38 GB to 3.5 GB.

### Fixed
- Windows: the default media folder could not be found (the app read only `HOME`), which broke the GUI's first call.
- Windows: folder paths in the chooser showed a `\\?\` prefix.
- The stdio MCP tools `plan_system_setup` and `provision_system` crashed (a blocking network call on the async runtime).
- Help popovers inside settings rows were permanently open, and annotated controls had a cluttered accessible name.
- macOS and Windows build and test fixes found by running the full suite natively on both.

## 1.4.1
Published release: the Rust-only migration, per-source work-directory discovery, native HDR10+ validation, YouTube
preparation updates, cross-platform stop-now reporting and responsive layout fixes. See `docs/RELEASE.md`.
