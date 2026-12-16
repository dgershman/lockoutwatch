# Brand images

These files are the sources for two images served from the site root:

| Source | Output | Size |
|---|---|---|
| `og.html` | `/og.png` (social link preview for `og:image` and `twitter:image`) | 1200x630 |
| `icon.html` | `/apple-touch-icon.png` (iOS home screen icon) | 180x180 |

Colors come from `:root` in `/assets/style.css`. The baseball is the header icon from `/index.html`, used unchanged. Oswald and Inter load from the same Google Fonts URL the site uses.

## Regenerate

You need Node 20 or newer, plus Google Chrome or Playwright's Chromium (`npx playwright install chromium`).

```sh
cd assets/brand
npm install
npm run render
```

`render.mjs` opens each HTML file in headless Chrome, waits for `document.fonts.ready`, and screenshots the `#card` element over the PNG at the repo root. It fails if Oswald or Inter didn't load, so a missing network connection can't produce an image in a fallback font.

Afterwards, check the sizes:

```sh
sips -g pixelWidth -g pixelHeight og.png apple-touch-icon.png
```

## Rules for the OG card

- Keep important content at least 60px from every edge, so cropped previews stay safe.
- No MLB or team logos.
- No em dashes, and no hyphens used as dashes.
- No day count or other dated facts, so the image never goes stale.
