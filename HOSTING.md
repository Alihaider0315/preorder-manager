# Hosting — Pre-Order Manager (Vercel + Neon Postgres)

This app is a Remix (Vite) Shopify app. Vercel auto-detects the Remix
framework when the GitHub repo is imported — no `vercel.json` and no custom
build/start commands are needed. The `start` script in `package.json`
(`remix-serve`) is only for self-hosting and is ignored by Vercel.

## Vercel project settings

- **Framework Preset:** Remix (auto-detected)
- **Build Command:** `npm run build` (the default is fine)
- **Root Directory:** repository root

## Environment variables (Vercel → Settings → Environment Variables)

Set these for the Production environment. Names only — never commit values.

| Name | Value source |
| --- | --- |
| `SHOPIFY_API_KEY` | The app's public `client_id` from `shopify.app.toml` (`05214e6719e5002b8d6aecfb08228b23`) |
| `SHOPIFY_API_SECRET` | Partner Dashboard → Apps → Pre-Order Manager → Settings → Client secret. Never write this value in any file or chat. |
| `SHOPIFY_APP_URL` | The Vercel deployment URL (e.g. `https://preorder-manager-<...>.vercel.app` or the custom domain). Only known after the first deploy — set it, then redeploy once. |
| `SCOPES` | Copy the scopes string from `shopify.app.toml`: `read_products,write_products,write_metafields,read_orders` |
| `DATABASE_URL` | Neon Postgres connection string for this app's Neon project/database (pooled connection string is fine). |

## Database migrations (one-time, and after every schema change)

Migrations are NOT run by the Vercel build. Run them once from a local
checkout with the production `DATABASE_URL` set:

```bash
npx prisma migrate deploy
```

The initial Postgres migration lives in
`prisma/migrations/20261130000000_init_postgres/` (creates the `Session`
table used by `PrismaSessionStorage` and the `PreorderSetting` table).

## After the first deploy

1. Set `SHOPIFY_APP_URL` in Vercel to the deployment URL and redeploy.
2. Run `npx prisma migrate deploy` against the Neon `DATABASE_URL`.
3. In the Shopify Partner Dashboard (Apps → Pre-Order Manager → Settings),
   set:
   - **App URL:** the same value as `SHOPIFY_APP_URL`
   - **Allowed redirection URL(s):**
     - `<SHOPIFY_APP_URL>/auth/callback`
     - `<SHOPIFY_APP_URL>/auth/shopify/callback`
     - `<SHOPIFY_APP_URL>/api/auth/callback`
4. Install the app on the dev store (Ali Apps Test) and run a smoke test:
   open the embedded admin, toggle pre-order on a product, check the
   storefront badge.

## Notes / risks

- `shopify.app.toml` currently carries no `application_url` / `[auth]`
  redirect configuration, so the App URL and allowed redirection URLs
  must be set in the Partner Dashboard (step 3 above). If the config is
  later linked via `shopify app config link`, keep the two in sync.
- Webhooks and app-proxy URLs in `shopify.app.toml` are relative paths, so
  they follow `SHOPIFY_APP_URL` automatically.
