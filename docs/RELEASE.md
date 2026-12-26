# Release and update workflow

HEVC Rebuild Studio uses the Tauri updater plugin with signed artifacts hosted in
GitHub Releases. The regular local build does not create updater signatures;
the release-only config enables them in CI.

## Published packages

`v1.6.1` is the current published release:
https://github.com/ImYourBoyRoy/hevc-rebuild/releases/tag/v1.6.1 (`v1.5.1` is the
previous one). Its 13 release assets cover Windows x64 NSIS, macOS Intel and Apple Silicon DMG/updater bundles,
Linux x64 AppImage/deb, updater signatures, and `latest.json`. The release
workflow verified the signed manifest against four platform entries and
confirmed no MSI asset is present. The `v1.4.0` tag remains an unreleased,
superseded candidate because its frontend responsive contract failed; the tag
was preserved and no GitHub Release was created for it. The `v1.6.0` tag is
likewise preserved and unpublished: its Linux lane failed because Tauri CLI 2.13
moved the AppImage tool that `tools/normalize-linux-appimage.sh` runs.

AppImages up to and including `v1.5.1` carry an updater signature made before
the file was normalized, so it does not match and in-app updating **to** those
versions is refused. From `v1.6.1` the script signs the final file and the
release workflow validates every signature against its asset.

Version 1.6.1 is the first published 1.6 release and adds the Linux packaging and signing fixes above. Version 1.6.0 lays the window out as a desktop application, reworks all eight
themes, adds command search, library filters and space-saved totals, keeps the
computer awake during jobs, and fixes stop-now, organizer rollback and orphaned
encoders; see `CHANGELOG.md`. Version 1.5.1 is a maintenance release: dependency and toolchain updates (Node 26,
pnpm 12, `sysinfo` 0.40 with a retrying resource-monitor handle, the patched
`cookie` crate), a single-`.deb` upgrade fix for the launcher hooks, and the
concise README; see `CHANGELOG.md`. Version 1.5.0 adds the headless `serve` mode (bearer-token login, read-only and
`--root` scoping, MCP over HTTP), the expanded in-app help and the security pass
recorded in `CHANGELOG.md`. Version 1.4.1 contained the Rust-only migration, dynamic per-source work-directory
discovery, native HDR10+ validation, YouTube preparation updates,
cross-platform stop-now reporting, and responsive layout fixes.

The release workflow produces:

- Windows x64: NSIS `setup.exe` only. MSI is deliberately not configured or published.
- macOS Apple Silicon: `.dmg`/`.app` output. Apple signing and notarization
  are optional and are not configured for the first release.
- macOS Intel: `.dmg`/`.app` output. Apple signing and notarization are
  optional and are not configured for the first release.
- Linux x64: `.AppImage` and `.deb` output built on Ubuntu 24.04.

The first release matrix covers the supported desktop architectures above. ARM
Linux and Windows ARM are intentionally not advertised until their native tool
availability and packaged runtime behavior are verified.

## Updater behavior

The desktop shell checks the signed GitHub Releases manifest five seconds after
startup and again every 24 hours. A new version appears in the application as a
banner with release notes and an explicit **Install & restart** action. The
installer is downloaded only after that action, signatures are checked by the
Tauri updater, and the application relaunches after installation when the host
allows it. A running scan, encode, repair, or queue rename blocks installation;
the user can choose **Later** and be prompted again for a newer release.

The self-update lane is for AppImage installs on Linux, NSIS installs on
Windows, and macOS installs when the app is distributed in an
updater-compatible bundle. Linux `.deb` users should update through
their package manager; the updater manifest intentionally selects the AppImage
for the Linux self-update entry rather than pretending a `.deb` can be safely
replaced in place.

`desktop/src-tauri/tauri.conf.json` contains the public updater key and the
future GitHub endpoint. `desktop/src-tauri/tauri.release.conf.json` enables
`createUpdaterArtifacts` only for release builds. Never commit the private
signing key.

## GitHub configuration

The public remote `ImYourBoyRoy/hevc-rebuild` is configured locally as `origin`.
The release workflow requires the updater signing key before a release tag is
pushed:

- `TAURI_SIGNING_PRIVATE_KEY`: the complete Tauri updater private key.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: only if the private key is
  password-protected; the current local key is intentionally unencrypted.

Apple signing and notarization secrets are not configured. They can be added
later when a Developer ID distribution lane is desired.

Generate a new updater key outside the repository with the Tauri CLI, keep the
private file in a local credential store, and copy only the public key into the
Tauri config. The checked-in public key is unique to this application and its
matching private key is kept outside the worktree at the time this workflow was
prepared.

## Release steps

1. Run the local checks from the root and `desktop/src-tauri` documented in the
   root `README.md`, including the interaction-map and waterfall checks.
2. Update the synchronized project version in `VERSION`, `package.json`,
   `desktop/package.json`, `desktop/src-tauri/Cargo.toml`, and
   `desktop/src-tauri/tauri.conf.json`.
3. Update release notes and commit the version change.
4. Create and push a matching tag such as `v1.4.1` only after the remote and
   GitHub secrets are ready.
5. The workflow runs CI, performs a clean native source-install check, rebuilds
   and launches a Linux AppImage CLI on Ubuntu 24.04/glibc, then builds the four native release lanes, creates a draft
   GitHub Release, uploads the signed `latest.json`, and verifies that all
   updater URLs map to uploaded assets, that every signature matches the bytes
   of its asset and the key in the app, and that no MSI asset exists.
6. Inspect the draft assets and publish the draft manually. Publishing the
   release makes it visible to the in-app updater.

No release tag or upload is performed by local development builds.

## When GitHub has no macOS machine

A macOS arm64 job can end without running a single step ("The job was not
acquired by Runner"). That is a capacity shortage, not a test result. Rerun it
with `gh run rerun <run> --failed`, but only after confirming that every
unsuccessful job has zero steps; anything else is a real failure to fix.

## Current validation boundary

The v1.6.1 release workflow (run 52004820519, all 14 jobs; three reruns were
needed, see below) and the earlier published releases passed Rust and frontend contracts, Linux source
installation, native compile lanes for Windows/macOS/Linux, the Ubuntu 24.04
AppImage rebuild-and-launch gate, and all four platform packaging lanes. The
Windows NSIS artifact and macOS DMGs were produced without MSI or Apple
code-signing/notarization inputs. The signed `latest.json` manifest was verified
against the uploaded assets, for v1.6.1 including all nine signatures against
the file bytes, before and after publishing. This does not replace clean installation of the
published packages, native GUI walkthroughs, real-media, accessibility, Apple
signing/notarization, or live updater installation evidence.

The Linux source installer and AppImage jobs are source/package gates. They do
not by themselves prove a clean install of the published AppImage, deb, NSIS,
or DMG, nor do they prove native dialogs, drag/drop, screen readers, or live
media behavior. Those remain explicit acceptance steps on the supported hosts.
