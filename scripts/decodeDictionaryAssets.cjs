#!/usr/bin/env node
// Materialise Technical Dictionary A-real hero WebPs from base64 text sources.
//
// Why: the GitHub snapshot-push route used for this repo is UTF-8 text only
// (<=16 MiB per commit), so the 753 binary WebPs (~67 MB) are stored as
// base64 in assets-src/technical-dictionary-real/*.webp.b64 with a sha256
// manifest, and decoded here before Vite copies public/ into dist/.
// Decoded files are gitignored; the .b64 files are the source of truth.
//
// Hooks: predev, prebuild, prebuild:vite, pages:prepare (see package.json).
// Also mirrors into dist/ when it already exists (content-only deploys that
// restore a cached dist/ and skip Vite still ship current heroes).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'assets-src', 'technical-dictionary-real');
const destDirs = [path.join(root, 'public', 'technical-dictionary')];
if (fs.existsSync(path.join(root, 'dist'))) {
  destDirs.push(path.join(root, 'dist', 'technical-dictionary'));
}

function fail(msg) {
  console.error(`[dictionary-assets] ERROR: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(srcDir)) fail(`missing ${srcDir}`);
const manifestPath = path.join(srcDir, 'manifest.json');
const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : {};
const entries = fs.readdirSync(srcDir).filter((f) => f.endsWith('.webp.b64')).sort();
if (entries.length === 0) fail('no .webp.b64 sources found');

let written = 0;
let unchanged = 0;
for (const entry of entries) {
  const name = entry.replace(/\.b64$/, '');
  const b64 = fs.readFileSync(path.join(srcDir, entry), 'utf8').replace(/\s+/g, '');
  const data = Buffer.from(b64, 'base64');
  const hash = crypto.createHash('sha256').update(data).digest('hex');
  if (manifest[name] && manifest[name] !== hash) {
    fail(`sha256 mismatch for ${name} (decoded ${hash}, manifest ${manifest[name]})`);
  }
  for (const destDir of destDirs) {
    fs.mkdirSync(destDir, { recursive: true });
    const dest = path.join(destDir, name);
    if (fs.existsSync(dest)) {
      const existing = crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
      if (existing === hash) { unchanged += 1; continue; }
    }
    fs.writeFileSync(dest, data);
    written += 1;
  }
}
console.log(
  `[dictionary-assets] ${entries.length} heroes decoded to ${destDirs.length} dest(s): ` +
  `${written} written, ${unchanged} unchanged, sha256 verified against manifest`
);
