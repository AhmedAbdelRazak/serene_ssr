# Serene SSR Production Checklist

See the [Serene Jannat storefront and campaign handoff](STORE_HANDOFF.md) for deployed revisions, catalog assets, analytics configuration, and the next browser checks.

## 1. Secrets and env safety
- Keep real secrets in server-only env vars (no `NEXT_PUBLIC_` prefix).
- Use `.env.local` only on server and never commit it.
- Use [`/.env.example`](./.env.example) as the template for public-safe vars.

## 2. Build and run
- Install deps: `npm ci`
- Build: `npm run build`
- Start: `npm run start`
- Run behind HTTPS reverse proxy (Nginx/Caddy) with gzip/brotli enabled.
- Carry the generated `public/pod-mockups` archive into each release alongside its committed index in `src/lib/data`. Keep older version folders while feeds and browsers still reference them.
- To regenerate mockups, pass a current POD catalog response, a new output folder, the matching index path, and an installed Chrome executable to `node scripts/build-pod-mockup-archive.mjs`. The builder downloads the variant’s Printify product photo, using the handle view for mugs and produces WebP storefront images and square JPEG catalog images. Advance the archive version when replacing its contents.

## 3. Crawl and SEO endpoints
- Verify:
  - `/robots.txt`
  - `/sitemap.xml`
  - `/google-merchant.xml`
  - `/facebook-feed.xml`
- Re-submit sitemap/feed URLs in:
  - Google Search Console
  - Google Merchant Center
  - Meta Commerce Manager

## 4. SEO quality checks
- Confirm canonical URLs match expected route + query params.
- Confirm product pages include JSON-LD Product schema.
- Confirm metadata updates for query params on:
  - `/our-products`
  - `/custom-gifts`
  - `/custom-gifts/[...segments]`
  - `/single-product/...`

## 5. Performance checks
- Run Lighthouse in production mode (mobile + desktop).
- Prioritize LCP image quality and caching from Cloudinary/CDN.
- Keep server response times low for dynamic XML routes.

