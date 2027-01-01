// Browser asset optimiser: Draco mesh compression + texture downsizing/re-encoding.
// Usage:  npm run optimize:assets                (all public/assets/*.glb, in place)
//         node scripts/optimize-assets.mjs a.glb b.glb [--force] [--dry-run]
// Dev-only tools, not needed to play or build:
//   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 draco3dgltf@1 sharp@0.35
// Files that already use KHR_draco_mesh_compression are skipped, so re-running is safe.
// Every re-encoded texture must stay at or above MIN_PSNR dB against its (resized) original, otherwise
// the original bytes are kept – that is the "no visible quality loss" guard.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, draco, listTextureSlots } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const force = args.includes('--force'), dryRun = args.includes('--dry-run');
let files = args.filter(a => !a.startsWith('--'));
if (!files.length) files = fs.readdirSync(path.join(root, 'public/assets')).filter(f => f.endsWith('.glb')).map(f => path.join(root, 'public/assets', f));

// Hero assets seen close-up keep 2048 px; scenery props are capped at 1024 px.
const HERO = new Set(['arabian-horse.glb']);
const MIN_PSNR = 40;          // dB; ≥40 is generally indistinguishable at normal viewing distance
const JPEG_LADDER = [[90, '4:2:0'], [92, '4:4:4'], [95, '4:4:4'], [97, '4:4:4']];
const BLOATED_JPEG_BPP = 4;   // bits per pixel above which a JPEG is re-encoded (q90 is typically 1–3 bpp)
const DRACO = { method: 'edgebreaker', encodeSpeed: 5, decodeSpeed: 5, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8, quantizeGeneric: 12 };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'draco3d.decoder': await draco3d.createDecoderModule(),
});

async function psnr(a, b, width, height) {
  const [x, y] = await Promise.all([a, b].map(img => sharp(img).resize(width, height, { fit: 'fill' }).removeAlpha().raw().toBuffer()));
  let sum = 0; for (let i = 0; i < x.length; i++) { const d = x[i] - y[i]; sum += d * d; }
  const mse = sum / x.length; return mse === 0 ? Infinity : 10 * Math.log10(255 * 255 / mse);
}

async function optimiseTexture(texture, cap) {
  const input = Buffer.from(texture.getImage());
  const meta = await sharp(input).metadata();
  const stats = await sharp(input).stats();
  const big = Math.max(meta.width, meta.height) > cap;
  const width = big ? Math.round(meta.width * cap / Math.max(meta.width, meta.height)) : meta.width;
  const height = big ? Math.round(meta.height * cap / Math.max(meta.width, meta.height)) : meta.height;
  const bpp = input.length * 8 / (meta.width * meta.height);
  const opaquePng = meta.format === 'png' && stats.isOpaque && input.length > 256 * 1024;
  const bloatedJpeg = meta.format === 'jpeg' && bpp > BLOATED_JPEG_BPP;
  if (!big && !opaquePng && !bloatedJpeg) return null;
  // Reference = original at target size, lossless. Lanczos3 keeps normal-map detail crisp.
  const reference = await sharp(input).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer();
  let output, mime, score;
  if (meta.format === 'png' && !stats.isOpaque) {
    output = await sharp(reference).png({ compressionLevel: 9, effort: 10 }).toBuffer(); mime = 'image/png'; score = Infinity;
  } else {
    // Quality ladder: take the smallest JPEG that clears the PSNR bar.
    mime = 'image/jpeg';
    for (const [quality, chromaSubsampling] of JPEG_LADDER) {
      output = await sharp(reference).jpeg({ quality, mozjpeg: true, chromaSubsampling }).toBuffer();
      score = await psnr(reference, output, width, height);
      if (score >= MIN_PSNR) break;
    }
    if (score < MIN_PSNR) {
      if (!big) return { kept: true, reason: `best PSNR ${score.toFixed(1)} dB < ${MIN_PSNR}` };
      // Downsizing is required: fall back to a lossless encode of the resized image.
      output = await sharp(reference).png({ compressionLevel: 9 }).toBuffer(); mime = 'image/png'; score = Infinity;
    }
  }
  if (!big && output.length >= input.length) return null;
  texture.setImage(new Uint8Array(output)).setMimeType(mime);
  return { from: `${meta.width}×${meta.height} ${meta.format} ${(input.length / 1024).toFixed(0)} KB`, to: `${width}×${height} ${mime.split('/')[1]} ${(output.length / 1024).toFixed(0)} KB`, psnr: score, slot: listTextureSlots(texture).join(',') };
}

const report = [];
for (const file of files) {
  const name = path.basename(file), before = fs.statSync(file).size;
  const doc = await io.read(file);
  if (!force && doc.getRoot().listExtensionsUsed().some(e => e.extensionName === 'KHR_draco_mesh_compression')) { console.log(`skip ${name} (already Draco)`); continue; }
  const cap = HERO.has(name) ? 2048 : 1024;
  const textures = [];
  for (const t of doc.getRoot().listTextures()) { const r = await optimiseTexture(t, cap); if (r && !r.kept) textures.push(r); else if (r?.kept) console.log(`  ${name}: kept texture (${r.reason})`); }
  await doc.transform(dedup(), prune(), draco(DRACO));
  const bytes = await io.writeBinary(doc);
  const after = bytes.length;
  if (after >= before) { console.log(`keep ${name}: optimised ${after} ≥ original ${before}`); continue; }
  if (!dryRun) fs.writeFileSync(file, bytes);
  report.push({ name, before, after, textures });
  console.log(`${dryRun ? 'would write' : 'wrote'} ${name}: ${(before / 1048576).toFixed(2)} MB → ${(after / 1048576).toFixed(2)} MB (−${(100 - after / before * 100).toFixed(0)}%)`);
  for (const t of textures) console.log(`    ${t.slot}: ${t.from} → ${t.to}, PSNR ${t.psnr === Infinity ? '∞' : t.psnr.toFixed(1)} dB`);
}
if (report.length) {
  const mb = n => (n / 1048576).toFixed(2) + ' MB';
  const total = report.reduce((a, r) => [a[0] + r.before, a[1] + r.after], [0, 0]);
  console.log('\n| Asset | Before | After | Saved |\n|---|---:|---:|---:|');
  for (const r of report) console.log(`| ${r.name} | ${mb(r.before)} | ${mb(r.after)} | ${(100 - r.after / r.before * 100).toFixed(0)}% |`);
  console.log(`| **Total** | **${mb(total[0])}** | **${mb(total[1])}** | **${(100 - total[1] / total[0] * 100).toFixed(0)}%** |`);
}
