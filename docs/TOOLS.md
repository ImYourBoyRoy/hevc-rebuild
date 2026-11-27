# Installation and external tools

The media engine uses external tools for media inspection and Matroska work.
The setup command installs or resolves them explicitly; it never silently
changes a user's selected executable override.

The GUI, CLI, MCP server, queue, and metadata workflows are intended to be
available on Linux, Windows, and macOS. Host setup, app-data locations, and
installer formats are platform adapters; see the [platform support contract](PLATFORM-SUPPORT.md).

One button installs and updates everything the app needs. It asks for your
administrator password once on Linux, for one approval on Windows, and for
nothing on macOS (Homebrew runs as you). The same plan is available from the
CLI (`json provision-plan`, then `json provision --confirm`) and MCP.

<p align="center"><img src="screenshots/HEVC-Rebuild-Studio-setup.png" alt="The Install and update everything dialog listing packages to install and update and the HDR10+ helper" width="520" /></p>

Required for a full rebuild:

- FFmpeg and FFprobe with the required x264/x265 encoders.
- MediaInfo command-line tools.
- MKVToolNix: `mkvpropedit`, `mkvmerge`, and `mkvextract`.
- The HDR10+ helper (`hdr10plus_tool`) when the selected media requires
  dynamic HDR10+ preservation.

## HDR10+ preservation

When **Preserve HDR10+** is on, the engine chooses a path automatically:

1. **Encode-time** — if the host libx265 was built with `HDR10_PLUS`, FFmpeg
   passes extracted JSON through `dhdr10-info` during the encode.
2. **Post-inject** — otherwise the encode keeps static HDR10/PQ signaling, then
   `hdr10plus_tool inject` rewrites the HEVC bitstream and remuxes (mkvmerge for
   Matroska rebuilds; FFmpeg for YouTube MP4). Output verification still runs.

Ubuntu package libx265 often lacks `HDR10_PLUS`; the inject path is the portable
default on those hosts. YouTube Upscale/Optimize re-encodes use the same inject
stack when the helper is present; per-file loss consent is only required when
the helper is missing.

Scratch/work folders default to a `.hevc-rebuild-work/` folder beside each
source file, keeping temporary outputs on the source media volume. This is the
`paths.work_root = "auto"` setting shown in the GUI under **Temporary work
storage**. Set it to an absolute folder to use a shared root. The same policy
is available to all clients: direct CLI runs accept `--work-root`, MCP
`start_media_run` accepts `work_root`, and `json work-directory --root PATH`
or MCP `inspect_work_directory` reports the dynamic resolution without creating
anything.

`HEVC_REBUILD_WORK_ROOT` remains a process-level override for an operator or
test and takes precedence over the saved setting. When the automatic source
folder is not writable, the app-state `work/` folder is used as a fallback and
reported to the caller. The engine never uses `/tmp`. For media tests, the
override can point at a folder on the media volume (for example
`Media_Examples/.hevc-rebuild-work`).

## Linux

Supported Ubuntu and Ubuntu-based Linux Mint systems use APT for FFmpeg,
MediaInfo, MKVToolNix, and Fontconfig. The HDR10+ helper is
downloaded from its official GitHub release and installed only after a published
SHA-256 digest or checksum sidecar verifies the archive.

```bash
sudo apt update
sudo apt install ffmpeg mediainfo mkvtoolnix fontconfig
```

The desktop setup screen does all of this in **one pass** ("Install & update
everything"): it shows the plan, asks for your administrator password **once**
(a single `pkexec` step that refreshes the catalog, installs missing packages
and updates the fixed package list, with `--no-remove`), then installs or updates
the HDR10+ helper in user space, which needs no password. The helper is checked
against the latest upstream release, so an out-of-date copy is updated, not just
a missing one. The same plan is available to automation:

```bash
hevc-rebuild-studio json provision-plan            # read-only: what would run, whether a password is needed
hevc-rebuild-studio json provision --confirm       # runs it; sudo asks for the password once on the terminal
```

MCP exposes `plan_system_setup` (read-only) and `provision_system`
(`confirm_plan=true`); the password prompt appears on the user's desktop and the
model never sees it. The app re-checks packages and the helper at launch and every
six hours and shows an "N UPDATES" notice in the header when something is missing
or outdated. The GUI, CLI, and MCP workflows themselves remain native Rust; the
commands above are only the host-tool installation lane.

## Windows

Windows setup uses the Windows Package Manager (`winget`) with fixed package
IDs for FFmpeg, MediaInfo, and MKVToolNix. The HDR10+ helper uses the official
Windows release asset and the same digest verification.

```powershell
winget install --exact --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
winget install --exact --id MediaArea.MediaInfo --accept-source-agreements --accept-package-agreements
winget install --exact --id MoritzBunkus.MKVToolNix --accept-source-agreements --accept-package-agreements
```

"Install & update everything" runs these (and `winget upgrade` for tools you
already have) from one elevated PowerShell script, so Windows asks you to
approve **once**. FFmpeg is the **full** build (`Gyan.FFmpeg`); the stripped
`Gyan.FFmpeg.Essentials` build leaves out libraries, and the app tells you when
it finds that one. `winget` must be installed (it ships as "App Installer" from the
Microsoft Store); if it is missing the setup dialog says so instead of
failing. The app also looks in `%LOCALAPPDATA%\Microsoft\WinGet\Links`, so
tools installed after the app started are found without restarting.
The Tauri Windows installer targets are configured, but a release still needs a
native Windows build and runtime acceptance pass.

## macOS

macOS setup uses Homebrew for FFmpeg, MediaInfo, and MKVToolNix. Homebrew runs as
you, so **no password is needed** for these installs and updates. Homebrew itself
needs Apple's Command Line Tools, so the environment check lists both
("Xcode Command Line Tools" and "Homebrew"); when either is missing, the setup
dialog shows the exact command to run in Terminal (`xcode-select --install`, then
the official Homebrew install command from [brew.sh](https://brew.sh/)). The app
never runs the Homebrew installer script itself. The HDR10+ helper uses the
official universal macOS release asset and verifies its SHA-256 digest before
installation.

```bash
brew install ffmpeg mediainfo mkvtoolnix
```

A macOS app started from Finder has a minimal `PATH`, so the app also searches
`/opt/homebrew/bin` and `/usr/local/bin` for tools. Desktop macOS installer
targets are configured, but a release still needs a native macOS build and
runtime acceptance pass.

## Which FFmpeg build

Use a **full** build. Ubuntu's `ffmpeg` package, Homebrew's `ffmpeg` and
`Gyan.FFmpeg` all include libx265 (required) and libx264. The environment check
reports whether the x265 inside your FFmpeg can write HDR10+ directly
(`hdr10plus_x265`); when it cannot, the app injects HDR10+ afterwards with the
`hdr10plus_tool` helper, which setup installs for you.

## Automatic updates

The app checks for missing or outdated tools at launch and every six hours and
shows an "N UPDATES" (or "SETUP NEEDED") badge in the header. **Settings >
Tool updates > Keep tools up to date automatically** (off by default) installs the
password-free updates (the HDR10+ helper, and Homebrew packages on macOS) in the
background while the app is idle. It never interrupts a conversion, opens a
window, or asks for a password; updates that need an administrator password are
only announced.

## Safety and verification

Use `--no-dependency-repair` to inspect existing tools without installing or
downloading anything. Tool downloads use bounded HTTPS requests, fixed upstream
hosts, archive-layout checks, atomic staging, and version smoke tests. Third-party
tool licenses remain separate from this project's PolyForm license.
