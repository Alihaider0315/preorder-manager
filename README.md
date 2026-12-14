# Pre-Order Manager

A Shopify app (by Digitrix — Ali Haider) that lets merchants **keep selling
products that are out of stock** by offering them as pre-orders with a clear
expected ship date.

When a product sells out, most stores just show “Sold out” and lose the sale.
Pre-Order Manager replaces that dead end with a “Pre-Order — ships 20 Dec”
badge and a pre-order call to action, per product, in a couple of clicks.

## Features (MVP)

- **Per-product pre-order toggle** — on/off for each product, from one admin
  page (`Pre-orders` in the app nav) listing the first 50 products with
  status and inventory. A search box filters by product title, so merchants
  with large catalogues can reach products beyond the first 50.
- **Expected ship date** — a date per product, shown on the storefront.
  Past dates are rejected on save.
- **Custom message** — e.g. “Available for pre-order — reserve yours today”.
- **Metafield-first storage** — settings live in product metafields, so the
  storefront and the admin can never drift out of sync:
  - `preorder.enabled` — `boolean`
  - `preorder.ship_date` — `date` (`1970-01-01` is the internal “unset”
    sentinel and is never displayed)
  - `preorder.message` — `single_line_text_field`
- **Theme app extension** (`extensions/preorder-badge`) — a “Pre-Order
  Badge” block for the product template that:
  - renders only when `preorder.enabled` is `true`,
  - shows “Pre-Order — ships {date}” plus the custom message,
  - optional merchant-editable **dispatch note** (block settings: toggle +
    text, e.g. “We'll email you as soon as your order ships.”) shown under
    the message, only on pre-order-enabled products,
  - relabels the product form's add-to-cart button to “Pre-Order Now”
    (configurable label, graceful no-op if the theme has no standard
    product form).
- **Optional local mirror** — a `PreorderSetting` Prisma model records the
  last saved settings per shop/product for reporting; metafields remain the
  source of truth.

## Architecture

```
app/
  shopify.server.ts            Shopify auth (official Remix template)
  db.server.ts                 Prisma client (SQLite in dev)
  routes/
    app.tsx                    Embedded app shell + nav (Home / Pre-orders)
    app._index.tsx             App home / explainer dashboard
    app.preorders.tsx          ⭐ Core MVP: product list loader (Admin
                               GraphQL), metafieldsSet action, Polaris UI
    webhooks.*.tsx             app/uninstalled, app/scopes_update (template)
prisma/
  schema.prisma                Session (template) + PreorderSetting
  migrations/                  Session table + PreorderSetting table
extensions/
  preorder-badge/              Theme app extension
    shopify.extension.toml
    blocks/preorder-badge.liquid   Badge block + button relabel script
    snippets/preorder-info.liquid  Badge / ship date / message markup
    locales/en.default.json
shopify.app.toml               App config, scopes:
                               read_products, write_products,
                               write_metafields, read_orders
```

Stack: official Shopify **Remix** app template, Polaris, App Bridge,
Prisma + SQLite (dev), Admin GraphQL API `2024-10` / app API version
`January25` (as in the template's `shopify.server.ts`).

## Setup

### Prerequisites

- A **free Shopify Partner account** — https://partners.shopify.com
  (create an app there / via the CLI, and a development store to test on).
- Node.js 20.19+ / 22.12+ (per `package.json` engines).
- The **Shopify CLI** — this is the npm CLI, used via `npx` below.

> ⚠️ Note: `/opt/hatch/bin/shopify` on the Digitrix dev machine is Shopify's
> merchant MCP connector, **not** the app development CLI. Do not use it for
> `app dev` / `app deploy`. Use `npx @shopify/cli@latest …` instead.

### Run locally

```bash
npm install
npx @shopify/cli@latest app config link   # link to your Partner app; fills client_id
npx @shopify/cli@latest app dev           # creates a tunnel, installs on your dev store
```

`app dev` sets `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`
and `SCOPES` in `.env` (never commit `.env` — it is git-ignored). Database
setup is handled by the template scripts:

```bash
npm run setup    # prisma generate && prisma migrate deploy
npm run build    # remix vite:build
```

### Use it

1. In the app, open **Pre-orders**, enable pre-order for a product, set the
   expected ship date and message, and save.
2. In the dev store: **Online Store → Themes → Customize → product
   template** — add the **Pre-Order Badge** block.
3. View the product page: the badge appears and the buy button reads
   “Pre-Order Now”. Turn pre-order off in the app and the badge disappears.

Merchants should also set the product's variants to **“Continue selling
when out of stock”** in Shopify admin so Shopify itself allows the
purchase — the app communicates the pre-order terms; Shopify's inventory
setting allows the checkout.

## App Store — next steps (not done in this MVP)

- [ ] Create the Partner app and link `client_id` in `shopify.app.toml`;
      deploy with `npx @shopify/cli@latest app deploy`.
- [ ] Production hosting (e.g. Fly.io / Render / a VPS) + a production
      database (move Prisma off SQLite), secrets in the host's env.
- [ ] Add the three mandatory compliance webhook handlers
      (`customers/data_request`, `customers/redact`, `shop/redact`) —
      stubs are commented in `shopify.app.toml`.
- [ ] App Store listing: name, description, screenshots, icon, pricing
      plan decision, support email, privacy policy URL.
- [ ] Test on a real development store end-to-end (install → enable
      pre-order → storefront badge → test order), including Dawn and at
      least one other theme for the button-relabel script.
- [ ] Pass Shopify App Store review (built-for-Shopify criteria, no
      placeholder content, working uninstall/data flows).

## Status

MVP code complete and committed locally. **Not yet built/run against a
live store** — `npm install` / `npm run build` and a dev-store test are
the first setup steps above, and no GitHub push has been made yet.

---

## Built by Ali Haider

Senior Full Stack Developer & WordPress expert from Karachi — founder of [Digitrix](https://digitrix.net) and [ToolsVato](https://toolsvato.com). 48+ live projects (24 WordPress/Shopify + 24 JavaScript/MERN), 7 free Shopify apps.

Hire me / see the full portfolio: [alihaiderdev.netlify.app](https://alihaiderdev.netlify.app/?utm_source=github&utm_medium=referral)
