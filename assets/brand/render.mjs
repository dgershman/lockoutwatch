// Renders the brand images from their HTML sources:
//   assets/brand/og.html   -> /og.png               (1200x630)
//   assets/brand/icon.html -> /apple-touch-icon.png (180x180)
//
// Usage (from the repo root, Node 20 or newer):
//   cd assets/brand && npm install && npm run render
//
// Uses the installed Google Chrome if there is one, otherwise Playwright's
// bundled Chromium (`npx playwright install chromium`). Oswald and Inter load
// from the same Google Fonts URL the site uses; the script waits for
// document.fonts.ready and fails if either face did not load, so a missing
// network connection can't produce an image in a fallback font.

import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

const jobs = [
  {
    src: 'og.html',
    out: 'og.png',
    width: 1200,
    height: 630,
    fonts: ['700 100px Oswald', '600 26px Oswald', '500 38px Inter', '600 30px Inter'],
  },
  { src: 'icon.html', out: 'apple-touch-icon.png', width: 180, height: 180, fonts: [] },
];

async function launch() {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {
    return await chromium.launch();
  }
}

const browser = await launch();
try {
  for (const job of jobs) {
    const page = await browser.newPage({
      viewport: { width: job.width, height: job.height },
      deviceScaleFactor: 1,
    });
    await page.goto(pathToFileURL(path.join(here, job.src)).href, { waitUntil: 'networkidle' });
    await page.evaluate(async (fonts) => {
      await Promise.all(fonts.map((f) => document.fonts.load(f)));
      await document.fonts.ready;
    }, job.fonts);
    const missing = await page.evaluate(
      (fonts) => fonts.filter((f) => ![...document.fonts].some((ff) =>
        ff.status === 'loaded' && f.includes(ff.family.replace(/"/g, '')) && f.startsWith(ff.weight))),
      job.fonts,
    );
    if (missing.length) {
      throw new Error(`${job.src}: fonts did not load: ${missing.join(', ')}`);
    }
    const out = path.join(root, job.out);
    await page.locator('#card').screenshot({ path: out, omitBackground: false });
    console.log(`wrote ${path.relative(root, out)} (${job.width}x${job.height})`);
    await page.close();
  }
} finally {
  await browser.close();
}
