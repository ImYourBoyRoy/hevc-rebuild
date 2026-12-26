# Dependency and toolchain record

Last reviewed: 2026-12-26.

The repository now records the current compatible stable direct dependencies in
desktop/package.json and desktop/src-tauri/Cargo.toml. The lockfiles were
regenerated with the pinned package manager after the manifest update.

## Toolchain

| Tool | Repository value | Reason |
| --- | --- | --- |
| Node | 26.15.1 via .nvmrc; CI major 26 | Active supported LTS line for the frontend |
| pnpm | 12.30.1 in packageManager and CI | Current pnpm 12 line; frozen-lockfile installs |
| Rust | stable in CI; local toolchain checked during validation | Tauri's current supported MSRV is enforced by the resolved dependency graph |
| Linux build baseline | Ubuntu 24.04 / glibc baseline | Release AppImage must be rebuilt and tested on the supported baseline |

## Direct package pins

Frontend direct ranges are synchronized to the current compatible releases:
Tauri JS API 2.13.0 / CLI 2.13.1, Tauri dialog 2.9.0, updater 2.14.1, Svelte
5.63.0, SvelteKit 3.7.0, Vite 8.4.6, adapter-static 4.0.2, lucide 1.96.0,
svelte-check 4.8.2, TypeScript 6.0.3, and the TypeScript-native 7.1.2 lane.

The Rust lockfile resolves Tauri 2.13.1/build 2.8.1, dialog 2.9.0, updater
2.14.1, rmcp 3.17.0, tokio 1.55.0, libc 0.2.192, serde_json 1.0.157,
unicode-normalization 0.1.26, toml 1.2.3, zip 9.10.1, and interprocess 2.4.11
for the opt-in local walkthrough channel. The ranges in Cargo.toml are floors
and were not raised; the lockfile decides. quick-xml and matchit are held back
by their parents.

These are compatibility updates, not a security conclusion. The lockfile and
CI checks remain authoritative for reproducibility. Do not introduce
prereleases or broad transitive upgrades without a concrete compatibility
reason.

## Verification

Run:

~~~bash
pnpm --dir desktop install --frozen-lockfile
pnpm --dir desktop check
pnpm --dir desktop check:tsgo
pnpm --dir desktop build
cargo update --manifest-path desktop/src-tauri/Cargo.toml
cargo test --manifest-path desktop/src-tauri/Cargo.toml --locked --lib
cargo clippy --manifest-path desktop/src-tauri/Cargo.toml --all-targets --locked -- -D warnings
~~~

The install script builds the native Tauri executable and never installs a
secondary language runtime or silently changes system package state. Linux
media-tool setup remains an explicit host-tool operation documented in
TOOLS.md.

## References

- [Tauri dependency updating](https://v2.tauri.app/develop/updating-dependencies/)
- [Tauri Linux prerequisites](https://v2.tauri.app/start/prerequisites/)
- [pnpm installation](https://pnpm.io/installation)
- [Node.js release lines](https://nodejs.org/en/about/previous-releases)
