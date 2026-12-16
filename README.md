# GLP Research

An e-commerce and education site for incretin-class research peptides: GLP-1, dual GIP/GLP-1, glucagon co-agonists and triple agonists. It has a storefront, a referenced research library, customer accounts, checkout and a full admin panel.

Built with **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS 4**, **Prisma** and **TypeScript**. Imagery was generated with Higgsfield (the logo, the product vials and their cut-outs, the lab photography, the article covers and the homepage video loop), plus public-domain and openly licensed archival plates credited in the footer and on the About page.

## Quick start

The database is Postgres. Any host works: a free [Neon](https://neon.tech) or [Supabase](https://supabase.com) database, or Postgres on your machine.

```bash
npm install            # also runs `prisma generate`
cp .env.example .env   # then set DATABASE_URL and AUTH_SECRET (openssl rand -base64 32)
npm run db:push        # create the tables
npm run db:seed        # load products, articles, demo customers & orders (wipes the database first)
npm run dev            # http://localhost:3000
```

The data model is `prisma/schema.prisma`, and the Prisma CLI's settings (the database URL and the seed command) are in `prisma.config.ts`, which also loads `.env`. The Prisma client is generated into `src/generated/prisma` (gitignored): import it from `@/generated/prisma/client`, or use `db` from `src/lib/db.ts`. `npm install` and `npm run build` generate it; after editing the schema, run `npx prisma generate` and `npm run db:push`.

Seeded logins:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@glpresearch.com` (or `SEED_ADMIN_EMAIL`) | `ChangeMe123!` (or `SEED_ADMIN_PASSWORD`) |
| Customer | `olivia.chen@example.com` | `Password123!` |

**Change the admin password before going live.** You can promote any account to admin from **Admin → Customers**.

## Design

The look is documented in **[DESIGN.md](DESIGN.md)**. Read it before changing any screen.

- **The idea:** the page is the object. The certificate of analysis that comes with every batch becomes the homepage, and every other screen is another piece of the same lab paperwork: data sheets, slips, a receipt, a register.
- **The live thing:** pick a compound on the homepage certificate and it reprints from that compound's latest batch, with its purity, mass, an HPLC trace and its amino-acid sequence marked against native GLP-1.
- **Type:** one typeface, Bricolage Grotesque, with optical sizing.
- **Colour:** navy ink on white and warm paper, with one tangerine accent for actions. Each compound keeps its label colour for its plate and swatches only.
- **Shape and finish:** square corners, paper edges cut with zigzags and scallops, and no gradients, shadows or hairline rules on resting elements.
- **App screens:** admin, account and checkout follow app-screen rules: quiet borders, pale status pills and right-aligned tabular figures.

### Design skills (`.claude/skills/`)

The project ships with the skills used to design it, so Claude Code sessions in this repo pick them up automatically:

| Skill | Source | What it does |
|---|---|---|
| `frontend-design` | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design) | Art direction: distinctive type, palette and layout, and avoiding templated defaults |
| `design-taste-frontend` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | Deals a researched direction and enforces a no-ornament house style. Includes a source linter and a real-browser inspector |
| `web-design-guidelines` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | Vercel's Web Interface Guidelines: accessibility, focus, forms, motion and copy |
| `vercel-react-best-practices` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | Vercel's React and Next.js performance rules |

Check a page against the house rules:

```bash
node .claude/skills/design-taste-frontend/scripts/lint.mjs src            # source scan
node .claude/skills/design-taste-frontend/scripts/inspect.mjs http://localhost:3000/shop   # real browser (needs Chrome; set CHROME_PATH)
```

## What's in it

**Storefront**
- **Homepage:** a certificate of analysis that reprints for any of the seven compounds and pins over the lab's photographs as you scroll; the three receptor classes; four stacked history sheets (native GLP-1 to triple agonists) with archival plates; the batch register with certificate lookup; the research shelf; the dispatch slip; and FAQs.
- **Catalogue (`/shop`):** compounds as specimen tiles, filtered by receptor class.
- **Product pages:** a full research monograph covering mechanism, published studies, specifications, sequence, batch certificates, storage and references, plus "Email me when it's back" for sold-out sizes.
- **Research library (`/research`):** 10 referenced articles, a glossary and a timeline.
- **Other pages:** compound comparison (`/compare`), certificate lookup by batch number (`/coa`), site search across compounds, articles, FAQs and batches (`/search`), FAQ, About, Contact and policy pages.
- **Plumbing:** the research-use terms in a strip at the top of every page, Open Graph images, sitemap, robots and manifest.

**Customers**
- **Sign-in:** register, sign in, and password reset, all rate-limited.
- **Account:**
  - an overview and order history with a progress tracker and timeline;
  - saved addresses;
  - profile and password settings;
  - an option to close the account.
- **Cart and checkout (guest or signed in):** prices are recalculated on the server, stock is checked, and coupons and standard or express shipping are applied. Payment is by bank transfer, PayID or crypto, with instructions shown after the order.
- **After ordering:**
  - **"I've sent payment"** notifies the store.
  - Customers can cancel while the order is unpaid.
  - A printable invoice is available.
  - Orders can be tracked at `/track`.

**Admin (`/admin`)**
- **Overview:** payments to match (customer-reported payments first), orders ready to pack, revenue and order figures, top compounds and stock.
- **Orders:**
  - filters and CSV export;
  - a status workflow that emails customers;
  - tracking numbers, notes and packing slips;
  - a **Customer says paid** queue with one-click Mark Paid.
- **Unpaid-order expiry:** orders still unpaid after the payment window (48 hours by default) are cancelled automatically, their stock is returned and the customer is emailed.
- **Catalogue:** products and variants, inventory, batch certificates, and **stock alerts** that email waiting customers when stock returns.
- **Everything else:** customers, coupons, articles (markdown editor), inbox and subscribers, email log, and store settings.

## Speed and SEO

**Static pages.** Every public page is served as static HTML from the CDN and refreshed when its content changes:
- home, catalogue, product pages, research library, articles, compare, FAQ, about and policies.

Anything that changes what they show calls `revalidateStorefront()` (`src/lib/revalidate.ts`):
- admin edits to products, stock, batches, articles and settings;
- new orders, cancellations and expiries.

The pages also refresh hourly as a backstop.

**Browser-side parts.** A few things are read in the browser so pages can stay static:
- The catalogue and library filters.
- The compound tabs on the homepage certificate.
- The signed-in name in the header. It comes from a readable `glp_who` cookie that holds only a first name. Real sessions stay in the httpOnly cookie and are checked on the server.

Search, certificate lookup, contact, sign-in, cart, checkout, account and admin render per request.

**Motion and media.**
- Scroll reveals are pure CSS (`animation-timeline: view()`), so no JavaScript runs for them.
- Images are served as AVIF or WebP, and only each page's main image loads eagerly.
- Files in `public/` are cached for 30 days.

**SEO.**
- Every public page has a title, description and canonical URL. Filtered views point at the unfiltered page.
- Structured data uses an Organization and WebSite (with a site search action) on the home page, plus `ItemList`, `Product` with offers, `Article`, `FAQPage` and `BreadcrumbList`.
- The sitemap lists only indexable pages, with images.
- `robots.txt` keeps private pages and search results out.

**Set `NEXT_PUBLIC_SITE_URL`** to your real domain. Canonicals, the sitemap and structured data use it. On Vercel it falls back to the production domain.

## Emails

Every transactional email is written to the admin **Email log**: welcome, order confirmation, new-order alert, payment report, status updates, back in stock, expiry and password reset. Set `RESEND_API_KEY` and `EMAIL_FROM` to also deliver them through [Resend](https://resend.com).

## Scheduled job

`vercel.json` runs `GET /api/cron/expire-orders` once a day at 17:00 UTC, early morning in Australia. Vercel's free Hobby plan allows one run a day; on Pro you can change the schedule to `0 * * * *` for hourly. The route needs `Authorization: Bearer $CRON_SECRET`; Vercel sends this automatically when `CRON_SECRET` is set in the project's environment variables. Outside Vercel, call it from any scheduler with that header, or use **Cancel Expired** in the admin.

## Deploying

The site runs on Vercel with a Postgres database. The build sets the database up itself (`scripts/prepare-db.mts`, run by `npm run build`):

- it creates any missing tables and columns (`prisma db push`), and stops the build rather than apply a change that would delete data;
- on a completely empty database, the first deploy, it loads the catalogue, batches, articles and an admin account. It never seeds a database that has anything in it.

**First deploy on Vercel**

1. **Connect a database.** In the Vercel project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project. This sets `DATABASE_URL` for you. Supabase works too, through the Supabase integration or by setting `DATABASE_URL` yourself (use the session pooler or direct connection for `DIRECT_URL` if `DATABASE_URL` is the transaction pooler).
2. **Add environment variables** under **Settings → Environment Variables**:

   | Variable | Value |
   |---|---|
   | `AUTH_SECRET` | a long random string: `openssl rand -base64 32` |
   | `SEED_ADMIN_EMAIL` | the email you'll sign in to the admin with |
   | `SEED_ADMIN_PASSWORD` | at least 8 characters. Only read on the first deploy |
   | `CRON_SECRET` | another random string, for the unpaid-order job |
   | `NEXT_PUBLIC_SITE_URL` | your domain, once you have one. Until then the Vercel domain is used |

3. **Connect a Blob store** for admin image uploads (see [Image uploads](#image-uploads) below). Without one, uploads fail on Vercel.
4. **Redeploy.** The first build creates the tables and loads the store content without demo customers or orders. Set `SEED_DEMO=true` before that first build if you want the demo data too.

If something is missing, the build stops with a message that says what to set. Production deploys come from the branch set as the production branch in Vercel (**Settings → Git**).

**Connection strings.** The site connects through node-postgres (Prisma 7's Postgres driver), so the URL must be a plain `postgres://` or `postgresql://` one; Prisma Accelerate (`prisma+postgres://`) URLs don't work. Unlike Prisma 6, node-postgres checks the server's TLS certificate when the URL says `sslmode=require`, and logs a one-time `SECURITY WARNING` about that mode (use `sslmode=verify-full` to silence it). Neon's certificates pass. If the build or the site fails with a certificate error such as `self-signed certificate in certificate chain` (Supabase signs with its own CA), either give Node the provider's CA certificate through `NODE_EXTRA_CA_CERTS`, or add `uselibpqcompat=true` to the URL (`?sslmode=require&uselibpqcompat=true`) to encrypt without checking the certificate, as Prisma 6 did.

**Elsewhere:** set the same variables, with `DATABASE_URL` pointing at your Postgres, and run `npm run build`.

### Image uploads

Admin uploads go to [Vercel Blob](https://vercel.com/docs/vercel-blob) when the project has Blob credentials, and to `./uploads` (served from `/api/uploads/…`) when it doesn't. A Vercel deployment's filesystem is read-only, so set up Blob before uploading in production:

1. In the Vercel dashboard, open **Storage** → **Create** → **Blob** and create a store with **Public** access. Uploaded images appear on public pages.
2. Connect the store to this project for Production and Preview. Vercel adds `BLOB_STORE_ID`, which the SDK pairs with the deployment's OIDC token; a static `BLOB_READ_WRITE_TOKEN` works too. Either one switches uploads to Blob.
3. Redeploy so the functions pick up the new variables.

Uploads are stored under `uploads/` in the store and saved as full `https://….public.blob.vercel-storage.com/…` URLs, which `next/image` already accepts.

**Locally**, leave both variables unset and uploads keep going to `./uploads`. To try Blob from your machine, copy the `BLOB_READ_WRITE_TOKEN` from the store's page in the dashboard into `.env`, or run `vercel env pull` if the store is connected to Development.

Images uploaded to `./uploads` earlier are still served from `/api/uploads/…` wherever that folder exists. It isn't committed or deployed, so re-upload any of them that production records use.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build (syncs the schema first, and seeds an empty database) / serve |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run test:e2e` | Playwright end-to-end tests (uses the dev server on :3000; seed first) |
| `npm run test:flows` | Customer journey checks: register, checkout, payment, cancel, invoices, rate limits, close account. Cleans up after itself |
| `npm run db:push` | Sync the Prisma schema to the database |
| `npm run db:seed` | **Wipe** and reseed demo data |
| `npm run db:reset` | Force-reset the schema and reseed |
| `npm run db:studio` | Open Prisma Studio |
| `npm run images` | Convert new PNGs in `public/images` to WebP |

## Content accuracy

Compound data and trial results were checked against PubChem/KEGG, FDA labels, PubMed and sponsor releases as of October 2026: formulas, molecular weights, CAS numbers, half-lives, regulatory status and trial results. Edit products and articles in the admin as new data is published.

## Compliance

The site presents every product as **for laboratory research use only, not for human or veterinary use**. It states this in a strip at the top of every page, on every product page, in compliance checkboxes at checkout and in a research use policy.

Peptides such as semaglutide and tirzepatide are prescription-only medicines in many countries; in Australia they are Schedule 4 under the TGA. You are responsible for making sure the business, its listings and its payment methods comply with the laws where you operate and sell. Get legal advice before launching.
