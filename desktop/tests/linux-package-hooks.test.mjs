import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const installHook = path.join(root, 'desktop/src-tauri/linux-post-install.sh');
const removeHook = path.join(root, 'desktop/src-tauri/linux-post-remove.sh');
const appConfig = JSON.parse(readFileSync(path.join(root, 'desktop/src-tauri/tauri.conf.json'), 'utf8'));
const packageManifest = readFileSync(path.join(root, 'desktop/src-tauri/Cargo.toml'), 'utf8');
const binaryName = packageManifest.match(/^name\s*=\s*"([^"]+)"/m)?.[1];
const desktopTemplate = readFileSync(path.join(root, 'desktop/src-tauri/linux.desktop.hbs'), 'utf8');
const startupWmClass = desktopTemplate.match(/^StartupWMClass=(.+)$/m)?.[1];

assert.ok(binaryName, 'the desktop package must define its Rust binary name');
assert.ok(startupWmClass, 'the desktop template must define StartupWMClass');
assert.equal(appConfig.bundle?.linux?.deb?.postInstallScript, path.basename(installHook));
assert.equal(appConfig.bundle?.linux?.deb?.postRemoveScript, path.basename(removeHook));

function isolatedHooks(t) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'hevc-rebuild-deb-hooks-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const applications = path.join(directory, 'applications');
  const bin = path.join(directory, 'bin');
  mkdirSync(applications);
  mkdirSync(bin);
  const cacheStub = path.join(bin, 'update-desktop-database');
  writeFileSync(cacheStub, '#!/bin/sh\nexit 0\n');
  chmodSync(cacheStub, 0o755);

  const prepare = (source, destination) => {
    const original = readFileSync(source, 'utf8');
    const systemPath = 'desktop_dir=/usr/share/applications';
    assert.equal(original.split(systemPath).length - 1, 1, 'test must isolate exactly one launcher path');
    const content = original.replace(systemPath, `desktop_dir=${applications}`);
    assert.ok(content.includes(`desktop_dir=${applications}`));
    assert.equal(content.includes(systemPath), false, 'test must never run a hook against the system launcher directory');
    writeFileSync(destination, content);
    chmodSync(destination, 0o755);
  };
  const postinst = path.join(directory, 'postinst');
  const postrm = path.join(directory, 'postrm');
  prepare(installHook, postinst);
  prepare(removeHook, postrm);

  const run = (hook, ...args) => execFileSync('/bin/sh', [hook, ...args], {
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  return {
    applications,
    postinst,
    postrm,
    run,
    legacy: path.join(applications, `${appConfig.productName}.desktop`),
    canonical: path.join(applications, `${appConfig.identifier}.desktop`),
  };
}

test('Linux package hooks preserve the launcher on upgrades and remove it on uninstall', (t) => {
  const hooks = isolatedHooks(t);
  writeFileSync(hooks.legacy, '[Desktop Entry]\nName=HEVC Rebuild Studio\n');

  hooks.run(hooks.postinst, 'configure');
  assert.equal(existsSync(hooks.canonical), true, 'fresh install creates the canonical launcher');
  assert.equal(existsSync(hooks.legacy), false, 'fresh install leaves one launcher id');

  // A normal upgrade unpacks a new legacy entry before the old postrm callback.
  writeFileSync(hooks.legacy, '[Desktop Entry]\nName=HEVC Rebuild Studio updated\n');
  hooks.run(hooks.postrm, 'upgrade', '1.6.0');
  assert.equal(existsSync(hooks.legacy), true, 'upgrade cleanup leaves the new package entry alone');
  hooks.run(hooks.postinst, 'configure', '1.5.0');
  assert.match(readFileSync(hooks.canonical, 'utf8'), /Name=HEVC Rebuild Studio updated/);
  assert.equal(existsSync(hooks.legacy), false, 'normal upgrade retains one launcher id');

  // Older releases ran this cleanup unconditionally after unpacking the new package.
  writeFileSync(hooks.legacy, '[Desktop Entry]\nName=HEVC Rebuild Studio next version\n');
  rmSync(hooks.canonical);
  rmSync(hooks.legacy, { force: true });
  hooks.run(hooks.postinst, 'configure');
  const recovered = readFileSync(hooks.canonical, 'utf8');
  const entries = Object.fromEntries(recovered.split(/\r?\n/)
    .filter((line) => line && !line.startsWith('[') && line.includes('='))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }));
  assert.equal(entries.Exec, binaryName);
  assert.equal(entries.Icon, binaryName);
  assert.equal(entries.Name, appConfig.productName);
  assert.equal(entries.StartupWMClass, startupWmClass);

  hooks.run(hooks.postrm, 'remove');
  assert.equal(existsSync(hooks.canonical), false, 'uninstall removes the unowned canonical launcher');

  writeFileSync(hooks.canonical, recovered);
  hooks.run(hooks.postrm, 'purge');
  assert.equal(existsSync(hooks.canonical), false, 'purge removes the unowned canonical launcher');
});
