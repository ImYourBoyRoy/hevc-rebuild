import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [manifestPath, releasePath, assetsDir, configPath] = process.argv.slice(2);
if (!manifestPath || !releasePath) {
  console.error("Usage: node tools/verify-release-manifest.mjs latest.json release.json [downloaded-assets-dir] [tauri.conf.json]");
  process.exit(2);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const release = JSON.parse(fs.readFileSync(releasePath, "utf8"));
const assets = new Set((release.assets ?? []).map((asset) => asset.name));
const requiredPlatforms = ["windows-x86_64", "darwin-aarch64", "darwin-x86_64", "linux-x86_64"];
const missing = [];

// Minisign: the signature must come from the key built into the app and match
// the exact bytes that will be downloaded, or the in-app updater refuses it.
const minisignLines = (encoded) => Buffer.from(encoded.trim(), "base64").toString("utf8").split(/\r?\n/);
function signatureMatches(publicKey, signature, bytes) {
  const key = Buffer.from(minisignLines(publicKey)[1] ?? "", "base64");
  const lines = minisignLines(signature);
  const signed = Buffer.from(lines[1] ?? "", "base64");
  const comment = (lines[2] ?? "").replace(/^trusted comment: /, "");
  const global = Buffer.from(lines[3] ?? "", "base64");
  if (key.length !== 42 || signed.length !== 74 || global.length !== 64) return false;
  if (!signed.subarray(2, 10).equals(key.subarray(2, 10))) return false;
  const verifier = crypto.createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), key.subarray(10)]),
    format: "der",
    type: "spki",
  });
  const message = signed.subarray(0, 2).toString("latin1") === "ED"
    ? crypto.createHash("blake2b512").update(bytes).digest()
    : bytes;
  const raw = signed.subarray(10);
  return crypto.verify(null, message, verifier, raw)
    && crypto.verify(null, Buffer.concat([raw, Buffer.from(comment)]), verifier, global);
}
let checkedSignatures = 0;

if (!manifest.version || typeof manifest.version !== "string") missing.push("manifest.version");
const tagVersion = String(release.tag_name ?? "").replace(/^v/, "");
if (tagVersion && manifest.version !== tagVersion) missing.push(`version:${manifest.version}!=${tagVersion}`);
if (!manifest.platforms || typeof manifest.platforms !== "object") missing.push("manifest.platforms");

for (const platform of requiredPlatforms) {
  const entry = manifest.platforms?.[platform];
  if (!entry) {
    missing.push(`platform:${platform}`);
    continue;
  }
  if (typeof entry.signature !== "string" || entry.signature.length < 20) missing.push(`signature:${platform}`);
  if (typeof entry.url !== "string" || !entry.url.startsWith("https://")) {
    missing.push(`url:${platform}`);
    continue;
  }
  const url = new URL(entry.url);
  const apiAssetMatch = url.hostname === "api.github.com"
    ? url.pathname.match(/^\/repos\/[^/]+\/[^/]+\/releases\/assets\/(\d+)$/)
    : null;
  if (apiAssetMatch) {
    const assetId = apiAssetMatch[1];
    if (!(release.assets ?? []).some((asset) => String(asset.id) === assetId)) {
      missing.push(`asset-id:${assetId}`);
    }
  } else {
    const assetName = decodeURIComponent(url.pathname.split("/").at(-1) ?? "");
    if (!assets.has(assetName)) missing.push(`asset:${assetName}`);
  }
}

if (assetsDir) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const config = JSON.parse(fs.readFileSync(configPath ?? path.join(root, "desktop/src-tauri/tauri.conf.json"), "utf8"));
  const publicKey = config.plugins.updater.pubkey;
  // Every entry, not only the required ones: a .deb install has its own.
  for (const [platform, entry] of Object.entries(manifest.platforms ?? {})) {
    const last = decodeURIComponent(String(entry.url ?? "").split("/").at(-1));
    const name = (release.assets ?? []).find((asset) => String(asset.id) === last)?.name ?? last;
    const file = path.join(assetsDir, path.basename(name));
    if (!fs.existsSync(file)) missing.push(`not-downloaded:${platform}:${name}`);
    else if (!signatureMatches(publicKey, String(entry.signature ?? ""), fs.readFileSync(file))) {
      missing.push(`signature-mismatch:${platform}:${name}`);
    } else checkedSignatures += 1;
  }
}

const msiAssets = [...assets].filter((asset) => asset.toLowerCase().endsWith(".msi"));
if (msiAssets.length) missing.push(`forbidden-msi:${msiAssets.join(",")}`);

if (missing.length) {
  console.error(`Release manifest verification failed: ${missing.join("; ")}`);
  process.exit(1);
}

console.log(`Release manifest verified for ${requiredPlatforms.length} signed platforms; no MSI assets present; ${assetsDir ? `${checkedSignatures} signatures match their files` : "signatures not checked against files"}.`);
