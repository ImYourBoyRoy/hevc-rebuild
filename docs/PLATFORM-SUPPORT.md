# Platform support contract

HEVC Rebuild Studio is a cross-platform desktop application. The user-facing
workflow is one product on Linux, Windows, and macOS:

- Media Library scan, persistent queue, file/folder picker, and drag-and-drop.
- Identify & organize, local artwork inspection, provider lookup, rename
  preview, poster storage, and metadata-only MKV creation.
- Check-only, short-test, full rebuild, YouTube preparation, reports, retained
  error outputs, and safe stop/retry behavior.
- The installed CLI, JSON actions, and local stdio MCP server.
- Theme, settings, app-data persistence, tool-path overrides, and credential
  storage through the operating system's secure store.

The behavior above must not be hidden or rejected merely because the host is
not Linux. A missing host capability must produce a precise, recoverable status
and leave the workflow available for setup or explicit executable selection.

## Host adapters

Only host integration varies by operating system:

| Concern | Linux | Windows | macOS |
| --- | --- | --- | --- |
| Tool setup | One-pass APT install and update (one password) | One-pass `winget` install and update (one approval) | One-pass Homebrew install and update (no password; Command Line Tools and Homebrew are checked first) |
| Required media tools | FFmpeg/FFprobe, MediaInfo, MKVToolNix; HDR10+ helper when dynamic HDR10+ preservation is needed | Same capabilities, resolved from PATH or selected `.exe` paths | Same capabilities, resolved from PATH or selected paths |
| HDR10+ helper | Verified upstream `.tar.gz` | Verified upstream `.zip` | Verified universal macOS `.zip` |
| Settings/profile paths | XDG config/state, or writable AppImage sidecar | Windows application/local-data folders | `Library/Application Support` and `Library/Logs` |
| Package targets | `.deb`, AppImage | NSIS | `.dmg`, `.app` |
| Resource telemetry | Linux metrics where available | Portable metrics; unavailable fields are reported as unknown | Portable metrics; unavailable fields are reported as unknown |

There is one Linux `.deb` for every Debian-based distribution (Debian, Ubuntu,
Linux Mint and others) and every desktop environment (GNOME, KDE Plasma, XFCE,
and so on); it installs a standard FreeDesktop launcher. Fresh installs,
upgrades (including the first upgrade from 1.5.0 and earlier) and re-installs
keep the launcher; only removal or purge deletes it. No operating system reboot
is part of the app update flow. A real-machine upgrade from 1.5.0 on a current
Ubuntu or Linux Mint system (XFCE was the reported case) remains a native
package acceptance check.

All GUI, CLI, JSON, and MCP media workflows use the shared native Rust
coordinators. No secondary scripting runtime is required. The HDR10+ helper remains an
optional host capability for sources that need dynamic-metadata preservation;
the engine fails closed for those files if the helper is absent, while SDR and
static HDR10 media continue through their normal paths.

## Release evidence

Source-level portability is not the same as a verified release. A release must
be built and checked on each target host, including:

1. clean installer/package installation and launch;
2. settings, queue, reports, credentials, and writable profile persistence;
3. native file/folder pickers and drag-and-drop;
4. read-only scan, metadata lookup, organizer preview, and a representative
   output-producing run with the host tools installed;
5. safe failure behavior, including retained `.error.mkv` and `.error.log`
   artifacts;
6. CLI and MCP startup from the installed executable; and
7. removal/upgrade behavior without overwriting user data.

The repository contains native CI/release lanes for Linux x64, Windows x64,
macOS Intel, and macOS Apple Silicon, plus a signed Tauri updater manifest
check. The first release does not require Apple signing or notarization; the
updater signing key is the only release secret required.

The public `v1.3.0` release completed GitHub Actions native package lanes for
Windows x64, macOS Intel, macOS Apple Silicon, and Linux x64. The Windows NSIS
bundle (with no MSI), macOS DMGs/app archives, Linux AppImage/deb, signed
updater artifacts, and `latest.json` manifest were uploaded and verified. The
earlier native Windows/macOS guest pass also supplied bounded CLI and browser
contract evidence. This is release package and manifest evidence—not a clean
installer installation, full GUI walkthrough, real-media run, accessibility
proof, Apple signing/notarization proof, or live updater installation.

See [TOOLS.md](TOOLS.md) for host tool setup, [USAGE.md](USAGE.md) for the
human workflows, and [SUPPORT.md](SUPPORT.md) for diagnostics and help.
