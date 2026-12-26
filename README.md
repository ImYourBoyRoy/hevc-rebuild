# <img src="desktop/src-tauri/icons/icon.png" alt="" width="44" height="44" valign="middle"> HEVC Rebuild Studio

<p align="center">
  <a href="https://github.com/ImYourBoyRoy/hevc-rebuild/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/ImYourBoyRoy/hevc-rebuild/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square" />
  <img alt="Targets" src="https://img.shields.io/badge/targets-Windows%20%7C%20macOS%20%7C%20Linux-5f6f64?style=flat-square" />
  <a href="LICENSE"><img alt="PolyForm Noncommercial license" src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-6b6158?style=flat-square" /></a>
</p>

Local-first desktop app that shrinks video to H.265/HEVC and keeps everything
else in the file intact. You review the plan, run a short test, and the
original is only replaced after the output passes validation.

<p align="center">
  <img src="docs/screenshots/HEVC-Rebuild-Studio-dark.png" alt="HEVC Rebuild Studio Library screen in the Dark theme" width="1000" />
</p>

## Features

- Re-encode video with CPU x265; copy audio, subtitles, chapters, attachments and supported metadata untouched.
- Metadata-only MKV: a validated new container without re-encoding.
- Review titles, posters, episodes and output names before anything is written.
- Separate YouTube upload copy; the source is never changed.
- One engine, four interfaces: desktop GUI, CLI/JSON, stdio MCP server, and a headless server (`serve`).
- One-pass tool setup and updates for FFmpeg, MediaInfo and MKVToolNix.
- Filter and sort the library, search every command with **Ctrl+K**, and see how much space your rebuilds saved.
- Keeps the computer awake during a job, shows progress on the taskbar or dock, and asks before closing on a running job.
- Plain-language help for every setting, including CRF, presets and film grain.

## Install

| Platform | Download from [Releases](https://github.com/ImYourBoyRoy/hevc-rebuild/releases) |
| --- | --- |
| Windows x64 | NSIS `setup.exe` |
| macOS (Intel, Apple Silicon) | `.dmg` |
| Linux x64 | AppImage, or one `.deb` for any Debian-based distro |

The app checks for updates, shows release notes and asks before installing.
Required media tools are installed from **Settings > Install & update
everything** ([details](docs/TOOLS.md)).

From source (Node and pnpm versions are pinned in `.nvmrc` and `package.json`):

```bash
cd desktop
pnpm install --frozen-lockfile
pnpm tauri dev
```

On Linux, `./install.sh` builds and installs from source.

## Use

Safest order: **Check only**, then **Short test**, then a reviewed **Full rebuild**.

```bash
# GUI
hevc-rebuild-studio

# CLI: inspect a library without writing anything
hevc-rebuild-studio cli "/path/to/Movies" --recursive --info-only

# JSON actions for scripts
hevc-rebuild-studio json environment
hevc-rebuild-studio json scan --root "/path/to/Movies" --recursive

# MCP server (stdio) and headless server
hevc-rebuild-studio --mcp
hevc-rebuild-studio serve
```

MCP client entry:

```json
{ "mcpServers": { "hevc-rebuild": { "command": "hevc-rebuild-studio", "args": ["--mcp"] } } }
```

All interfaces share the same settings, planning, validation and stop
controls. Full command, MCP and headless reference: [docs/USAGE.md](docs/USAGE.md).

## Modes

| Mode | Result |
| --- | --- |
| Check only | Reads the media and reports compatibility. Writes nothing. |
| Metadata-only MKV | New MKV, video not re-encoded. |
| Short test | Bounded test encode at the same CRF (21 by default). |
| Full rebuild | Encodes selected video tracks to HEVC and validates the result. |
| YouTube prep | Separate upload copy. **Upscale** lifts 720p/1080p to 1440p/4K for YouTube's higher bitrate tier; **Optimize** keeps large sources and re-encodes only when needed. |

HDR10+ is preserved when the host supports it; Dolby Vision is skipped by
default. Details: [docs/USAGE.md](docs/USAGE.md#modes) and [docs/TOOLS.md](docs/TOOLS.md).

## Safety and privacy

- Originals stay untouched until the replacement passes validation.
- Existing files are never overwritten; failed outputs are kept as `.error.mkv` and `.error.log`.
- Scratch space defaults to a `.hevc-rebuild-work/` folder beside each source and never uses `/tmp`. Override with `--work-root` or `HEVC_REBUILD_WORK_ROOT`.
- Media, queue state, reports and credentials stay local. Metadata lookups send only the cleaned title.

## Documentation

| Need | Read |
| --- | --- |
| Workflows, CLI, MCP, headless | [docs/USAGE.md](docs/USAGE.md) |
| FFmpeg, MediaInfo, MKVToolNix setup | [docs/TOOLS.md](docs/TOOLS.md) |
| Windows, macOS, Linux support | [docs/PLATFORM-SUPPORT.md](docs/PLATFORM-SUPPORT.md) |
| Troubleshooting | [docs/SUPPORT.md](docs/SUPPORT.md) |
| Themes | [docs/THEMES.md](docs/THEMES.md) |
| Releases, CI, signing | [docs/RELEASE.md](docs/RELEASE.md) |
| Repository layout | [docs/PROJECT-STRUCTURE.md](docs/PROJECT-STRUCTURE.md) |
| Architecture and validation notes | [docs/maintainer/](docs/maintainer/README.md) |
| Contributor and agent rules | [AGENTS.md](AGENTS.md) |

## Development

Maintainer compile, test, and release gates are intended for the sibling
Remote_Build server. The required gate list is in AGENTS.md. The live MCP
project list checked 2026-12-08 contains no HEVC project or verified
HEVC-specific Remote_Build adapter, so do not upload the checkout through a
guessed task or run repeated native builds on the workstation. A local Tauri
dev session is reserved for interactive native
QA; close it when the walkthrough ends. Reuse the remote project cache, and
request a cold build only after toolchain/lockfile changes, a cache fault, a
configured cache threshold, or for release acceptance.

The commands below are the gate checklist, not a routine local build recipe.
Run them through a reviewed Remote_Build adapter once one is available.

```bash
cd desktop
pnpm install --frozen-lockfile
pnpm check && pnpm check:tsgo && pnpm build

cd src-tauri
cargo fmt --all -- --check
cargo test --locked --lib
cargo clippy --all-targets --locked -- -D warnings
```

The full gate list, including the headless build and generated-map checks, is
in [AGENTS.md](AGENTS.md#verification-and-release-gates). Releases are built by
GitHub Actions from a version tag; local development publishes nothing.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). Commercial use needs a separate
license. Maintained by [Roy Dawson IV](https://github.com/imyourboyroy).
