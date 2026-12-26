import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const normalize = path.join(root, 'tools/normalize-linux-appimage.sh');
const verifyManifest = path.join(root, 'tools/verify-release-manifest.mjs');
const tauri = path.join(root, 'desktop/node_modules/.bin/tauri');
const config = JSON.parse(readFileSync(path.join(root, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
const linuxOnly = { skip: process.platform !== 'linux' && 'Linux packaging only' };

// A throwaway key and a stand-in for linuxdeploy: the real signer runs, the
// real signing key is never needed.
function fixture(t, pluginPath) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hevc-rebuild-appimage-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bundle = path.join(dir, 'appimage');
  const appdir = path.join(bundle, `${config.productName}.AppDir`);
  const applications = path.join(appdir, 'usr/share/applications');
  mkdirSync(applications, { recursive: true });
  writeFileSync(path.join(applications, `${config.productName}.desktop`), '[Desktop Entry]\n');
  writeFileSync(path.join(appdir, `${config.productName}.png`), 'icon');
  const appimage = path.join(bundle, `${config.productName}_${config.version}_amd64.AppImage`);
  writeFileSync(appimage, 'as built by tauri');

  const plugin = path.join(dir, 'cache/tauri', pluginPath);
  mkdirSync(path.dirname(plugin), { recursive: true });
  writeFileSync(plugin, '#!/bin/sh\nprintf "normalized" > "$LDAI_OUTPUT"\n');
  chmodSync(plugin, 0o755);

  const key = path.join(dir, 'throwaway.key');
  const base = { ...process.env, HOME: dir, XDG_CACHE_HOME: path.join(dir, 'cache') };
  delete base.TAURI_SIGNING_PRIVATE_KEY;
  delete base.TAURI_SIGNING_PRIVATE_KEY_PATH;
  // GitHub passes an unset password secret as an empty string.
  base.TAURI_SIGNING_PRIVATE_KEY_PASSWORD = '';
  const generated = spawnSync(tauri, ['signer', 'generate', '--ci', '-p', '', '-w', key], { env: base, encoding: 'utf8' });
  assert.equal(generated.status, 0, generated.stderr);
  const signing = { ...base, TAURI_SIGNING_PRIVATE_KEY: readFileSync(key, 'utf8').trim() };
  const signed = spawnSync(tauri, ['signer', 'sign', appimage], { env: signing, encoding: 'utf8' });
  assert.equal(signed.status, 0, signed.stderr);

  const configPath = path.join(dir, 'tauri.conf.json');
  writeFileSync(configPath, JSON.stringify({ plugins: { updater: { pubkey: readFileSync(`${key}.pub`, 'utf8').trim() } } }));
  const verify = () => {
    const name = path.basename(appimage);
    const entry = { url: 'https://api.github.com/repos/o/r/releases/assets/7', signature: readFileSync(`${appimage}.sig`, 'utf8') };
    const platforms = Object.fromEntries(['windows-x86_64', 'darwin-aarch64', 'darwin-x86_64', 'linux-x86_64'].map((id) => [id, entry]));
    writeFileSync(path.join(dir, 'latest.json'), JSON.stringify({ version: config.version, platforms }));
    writeFileSync(path.join(dir, 'release.json'), JSON.stringify({ tag_name: `v${config.version}`, assets: [{ id: 7, name }] }));
    return spawnSync(process.execPath, [verifyManifest, path.join(dir, 'latest.json'), path.join(dir, 'release.json'), bundle, configPath], { encoding: 'utf8' });
  };
  const run = (env) => spawnSync('bash', [normalize, bundle], { env, encoding: 'utf8' });
  return { appimage, base, signing, run, verify };
}

const layouts = {
  'Tauri CLI 2.13': 'linuxdeploy-plugin-appimage-x86_64/linuxdeploy-plugin-appimage.AppImage',
  'Tauri CLI 2.12': 'linuxdeploy-plugin-appimage.AppImage',
};
for (const [label, pluginPath] of Object.entries(layouts)) {
  test(`the published AppImage is the one that was signed (${label} tool cache)`, linuxOnly, (t) => {
    const f = fixture(t, pluginPath);
    assert.equal(f.verify().status, 0, 'the signature Tauri made matches the file Tauri built');
    const result = f.run(f.signing);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(f.appimage, 'utf8'), 'normalized');
    const verified = f.verify();
    assert.equal(verified.status, 0, verified.stderr);
    assert.match(verified.stdout, /4 signatures match their files/);
  });
}

test('an outdated signature is refused, by the packager and by the release check', linuxOnly, (t) => {
  const f = fixture(t, layouts['Tauri CLI 2.13']);
  const result = f.run(f.base);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /outdated signature/);
  const verified = f.verify();
  assert.equal(verified.status, 1);
  assert.match(verified.stderr, /signature-mismatch:linux-x86_64/);
});
