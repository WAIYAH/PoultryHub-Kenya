// Generates the PNG app icons from public/favicon.svg (P2B-10, SEO-06). Offline; the outputs are
// committed, so builds never run this. Rerun after the logo changes (decision D2):
//
//   pnpm icons
//
// - apple-touch-icon.png (180): iOS fills transparency with black, so the mark sits on cream.
// - icon-192.png, icon-512.png: the round mark on transparency (manifest, purpose "any").
// - icon-maskable-512.png: cream background with the mark inside the 80% safe zone, so Android
//   can crop it to any shape (manifest, purpose "maskable").
import { readFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

const publicDir = path.resolve(import.meta.dirname, "../public");
const svg = readFileSync(path.join(publicDir, "favicon.svg"));
const CREAM = "#faf8f1"; // --color-cream-50 (DESIGN_SYSTEM.md §3.1)

/** The mark rendered at `size` px, centred on a `canvas` px square of `background`. */
async function icon(file, { canvas, size = canvas, background = null }) {
  const mark = await sharp(svg, { density: 72 * (size / 40) * 2 })
    .resize(size, size)
    .png()
    .toBuffer();
  const base = sharp({
    create: {
      width: canvas,
      height: canvas,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  });
  const offset = Math.round((canvas - size) / 2);
  await base
    .composite([{ input: mark, left: offset, top: offset }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(publicDir, file));
  console.log(`wrote public/${file}`);
}

await icon("apple-touch-icon.png", { canvas: 180, size: 144, background: CREAM });
await icon("icon-192.png", { canvas: 192 });
await icon("icon-512.png", { canvas: 512 });
await icon("icon-maskable-512.png", { canvas: 512, size: 352, background: CREAM });
