# Sampul

Paste a page URL and download a cover image built from its Open Graph metadata. The OG image becomes the background, the OG title is overlaid at the bottom, and the site name sits in the top-right corner.

Built with SvelteKit 3, Svelte 5 (runes), TypeScript and Tailwind CSS 4. No database, no authentication.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # type-check
npm run build
```

Requires Node 20 or newer. The project uses `adapter-auto`; for self-hosting, switch to `@sveltejs/adapter-node`. The API routes rely on Node's `http`, `dns` and `zlib`, so they need a Node runtime (not an edge runtime).

## Features

- Scrapes `og:title`, `og:image`, `og:site_name`, `og:description` and `og:url` on the server.
- Fallbacks: site name falls back to the hostname; title falls back to `<title>`, then the hostname; relative image URLs are resolved to absolute; a missing or broken image falls back to a generated gradient placeholder.
- Aspect ratios: 16:9 (1920×1080), 4:3 (1600×1200), 9:16 (1080×1920), 3:4 (1200×1600), 1:1 (1440×1440).
- Titles auto-size, wrap, balance their lines, and end in an ellipsis if they overflow the line limit (3 to 5 lines depending on ratio).
- Downloads a PNG named `<title>-<ratio>.png`, with unsafe filename characters removed.
- Loading, error and empty states; responsive two-column layout on desktop, stacked on mobile.

## How it works

```
src/
├── routes/
│   ├── +page.svelte              page state: form, ratio, metadata, download
│   └── api/
│       ├── og/+server.ts         GET ?url=  → OG metadata as JSON
│       └── image/+server.ts      GET ?url=  → same-origin image proxy
└── lib/
    ├── types.ts                  shared types
    ├── components/               UrlForm, AspectRatioSelector, MetadataList, CoverPreview
    ├── cover/
    │   ├── ratios.ts             ratio definitions and output sizes
    │   ├── render.ts             canvas drawing (background, overlay, site name, title)
    │   ├── text.ts               wrapping, fitting, balancing, ellipsis
    │   ├── image.ts              image loading and font readiness
    │   └── download.ts           filename sanitizing and PNG export
    └── server/                   server-only code
        ├── net-safety.ts         SSRF protection and the safe HTTP client
        ├── open-graph.ts         HTML head parser and metadata fallbacks
        └── respond.ts            error to HTTP response mapping
```

**One renderer for preview and export.** `renderCover()` draws onto a single canvas at full output resolution. The preview is that same canvas scaled down by CSS, and Download calls `toBlob()` on it, so the file matches what you see.

**Why an image proxy.** Drawing a cross-origin image onto a canvas taints it and blocks export. The browser loads the OG image through `/api/image`, which fetches it server-side and serves it from your own origin.

## API

### `GET /api/og?url=<page url>`

A missing scheme is treated as `https://`. Returns:

```json
{
  "finalUrl": "https://example.com/post",
  "title": "Post title",
  "siteName": "Example",
  "description": "…",
  "url": "https://example.com/post",
  "image": "https://example.com/cover.png",
  "missing": ["description"]
}
```

`missing` lists the OG properties not found on the page (`title`, `image`, `siteName`, `description`, `url`). On failure the response is `{ "error": "message", "code": "…" }` with status 400 (invalid or blocked URL), 413, 422 (not a web page), 502 (unreachable or bad upstream status) or 504 (timeout).

### `GET /api/image?url=<absolute image url>`

Returns the image bytes. Only PNG, JPEG, GIF, WebP, AVIF and BMP are served, detected from the file's magic bytes. SVG and everything else is rejected.

## Security

Both endpoints fetch user-supplied URLs, so they are guarded:

- Only `http` and `https`, on ports 80, 443, 8080 and 8443. No embedded credentials.
- Loopback, private, link-local, carrier-grade NAT, multicast, documentation, NAT64, 6to4, Teredo and IPv4-mapped ranges are blocked, as are `localhost`, single-label hostnames and names ending in `.local`, `.internal` and similar.
- Addresses are validated at connect time inside a custom DNS `lookup`, so the IP that was checked is the IP that is contacted. This prevents DNS rebinding.
- Redirects are followed manually (maximum 5) and every hop is validated again.
- Timeouts: 8 s for pages and 10 s for images, covering redirects and body download.
- Size limits: 2 MB of HTML (read up to the limit, then truncated, since meta tags live in `<head>`) and 12 MB for images (rejected if larger). Limits apply after decompression.
- The HTML parser is a single linear pass with a work budget. It reads only `<meta>` and `<title>` in the head, skips comments, scripts and styles, and never renders or executes anything. Scraped values are treated as plain text.
- Proxied images are served with `nosniff` and a restrictive CSP.

Not included: rate limiting. If you expose `/api/image` publicly, add rate limiting at your edge or in a hook, since it will fetch any public image for any caller.

## Fonts

The UI and the cover title use Bricolage Grotesque, loaded from Google Fonts in `src/app.html`. The canvas waits up to 2.5 s for it before the first render. If it can't load, system fonts are used. To self-host, replace the `<link>` tags and keep `FONT_FAMILY` in `src/lib/cover/render.ts` in sync.

## Customizing

- **Sizes and line limits:** edit `src/lib/cover/ratios.ts`.
- **Design:** gradients, padding, font sizes and the site-name pill are in `src/lib/cover/render.ts`. Sizes scale from the shorter canvas side, so every ratio keeps the same proportions.
- **Placeholder look:** `drawPlaceholder()` in `render.ts`. Its colors are derived from the site name, so each site gets a consistent gradient.
- **Import alias:** this project uses the scaffold's `#lib/*` alias, which requires file extensions in imports (for example `#lib/cover/ratios.ts`).

## Limitations

- Pages that render their meta tags only with client-side JavaScript won't have OG data, because pages are fetched but never executed.
- Some sites block automated requests and return an error status; the error is shown in the UI.
- Line breaking inside long unspaced text (such as CJK) uses the browser's word segmenter and falls back to character breaks.
