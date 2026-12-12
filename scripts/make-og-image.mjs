// One-off (re-runnable) generator for public/brand/og-image.png (1200x630):
// brand-purple gradient background, centred shield logo, Latin app name.
// Uses only the already-installed `sharp` package. Run: node scripts/make-og-image.mjs
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1200;
const H = 630;

const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#6E2380"/>
        <stop offset="1" stop-color="#4E3380"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
  </svg>`,
);

const logo = await sharp(join(root, 'public/brand/logo.png')).resize({ height: 340 }).png().toBuffer();
const logoMeta = await sharp(logo).metadata();

const text = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="160">
    <text x="${W / 2}" y="72" text-anchor="middle" font-family="sans-serif" font-size="56" font-weight="bold" fill="#FFFFFF">WE Focus Stations</text>
    <text x="${W / 2}" y="120" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#E8D2F1">WE Applied Technology School · Tur Sinai</text>
  </svg>`,
);

const out = join(root, 'public/brand/og-image.png');
await sharp(background)
  .composite([
    { input: logo, left: Math.round((W - (logoMeta.width ?? 0)) / 2), top: 56 },
    { input: text, left: 0, top: 430 },
  ])
  .png()
  .toFile(out);
process.stdout.write(`Wrote ${out} (${W}x${H})\n`);
