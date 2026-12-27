# Storefront release and verification

## Catalog and landing pages

The glass collection at `/glass` lists stocked products in enabled categories, with price, dimensions when supplied, and single-piece US shipping. Its `type` filter accepts `vases`, `wind-chimes`, `bowls`, `gazing-balls`, `birdhouses`, `decor` and `seasonal`. Keep custom gifts and existing product links available independently.

The Google Merchant feed uses `custom_label_2=glass` for eligible stocked designs and `custom_label_1` for the group. Paid listings should use reviewed offer IDs. Keep the previous versions of the generated POD mockup archive available when deploying the committed indexes. See [release checklist](PRODUCTION_CHECKLIST.md).

## Measurement and orders

Use one GA4 purchase import per campaign and compare results with captured transactions. The payment event separates merchandise and shipping. Ads measurement requires both analytics and marketing permission. Personalization stays off. Respect the privacy signal and keep account, admin and other private routes out of measurement. Never place an order in production to test an event.

Signed-out visitors to `/admin` are sent to sign-in. Authorized administrators can check the orders queue, search history and review the status and payment independently. Cancelling an order and refunding payment are separate operations. Confirm an ambiguous inventory adjustment before repeating it.

## Checks

Run the following on Node 24 from this directory. The browser test expects a running local production build, Chrome and the sibling backend's Puppeteer installation. The test intercepts the API and uses synthetic data.

```sh
node --test tests/*.test.mjs
npm run build
npm start -- --hostname 127.0.0.1 --port 3419
# in a second terminal
node scripts/check-admin-orders.mjs 3419
node scripts/monitor-glass.mjs
```

The catalog monitor reads the public feed, collection pages and sampled product pages. Use `--ids` with comma-separated offer IDs for additional coverage. It emits a JSON summary and exits 0 on success, 1 for a failed check or 2 for invalid arguments. It cannot modify products, budgets or orders. Keep deployment paths, account records, credentials and monitoring logs outside this public repository.
