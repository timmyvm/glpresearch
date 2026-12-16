// Runs before `next build` (see the build script in package.json). The public pages are
// pre-rendered from the database, so the build needs a database that exists, has the current
// tables and has content in it.
//
//   1. Finds the database URL, or stops with the steps to connect one.
//   2. `prisma db push` creates any missing tables and columns. It never drops data: a schema
//      change that would lose data stops the build instead.
//   3. On a completely empty database (the first deploy) it loads the store content and an
//      admin account. A database with anything in it is never seeded, because seeding wipes.
//
// SKIP_DB_SETUP=1 skips steps 2 and 3.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

// Local builds read .env.local and .env, like Next does. Variables already set win,
// and on Vercel they are all set by the project, so nothing is read from disk there.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const env = process.env;
const onVercel = Boolean(env.VERCEL);

// The same order as src/lib/db.ts. The Vercel integrations name these differently:
// Neon sets DATABASE_URL and DATABASE_URL_UNPOOLED, Supabase sets POSTGRES_PRISMA_URL and
// POSTGRES_URL_NON_POOLING. Schema changes go over the direct (unpooled) connection.
const url = env.DATABASE_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL;
const directUrl = env.DIRECT_URL || env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || url;

function stop(lines) {
  console.error(`\n✖ ${lines.join("\n  ")}\n`);
  process.exit(1);
}

if (!url) {
  stop([
    "No database is connected, and the pages are built from the database.",
    "",
    onVercel
      ? "In Vercel: open this project → Storage → Create Database → Neon (Postgres), connect it to this project, then Redeploy."
      : "Set DATABASE_URL in .env to a Postgres connection string (postgresql://…), e.g. a free Neon or Supabase database.",
    "Any Postgres works: set DATABASE_URL to its connection string.",
  ]);
}

if (!/^(prisma\+)?postgres(ql)?:\/\//.test(directUrl)) {
  stop([
    `DATABASE_URL must be a Postgres connection string (postgresql://…), not "${directUrl.split(":")[0]}:".`,
    "The site moved from a local SQLite file to Postgres so it can run on Vercel.",
  ]);
}

if (env.SKIP_DB_SETUP) {
  console.log("SKIP_DB_SETUP is set: leaving the database schema and content as they are.");
  process.exit(0);
}

const run = (args, extraEnv = {}) =>
  spawnSync("npx", ["--no-install", ...args], {
    stdio: "inherit",
    env: { ...env, DATABASE_URL: directUrl, ...extraEnv },
    shell: process.platform === "win32",
  }).status;

console.log("Syncing the database schema…");
if (run(["prisma", "db", "push", "--skip-generate"]) !== 0) {
  stop([
    "Couldn't update the database schema (Prisma's message is above).",
    "If it couldn't reach the database, check the connection string and that the database is running.",
    "If the change would delete data, apply it on purpose from your own machine with",
    "`npx prisma db push --accept-data-loss` once you're sure, then deploy again.",
  ]);
}

const db = new PrismaClient({ datasourceUrl: directUrl });
const counts = await Promise.all([db.user.count(), db.product.count(), db.article.count(), db.order.count(), db.setting.count()]);
await db.$disconnect();

if (counts.some((n) => n > 0)) {
  console.log("The database already has content: not seeding.");
  process.exit(0);
}

// First deploy. A public site must not start with the documented default admin password.
const adminPassword = env.SEED_ADMIN_PASSWORD ?? "";
if (onVercel && (adminPassword.length < 8 || adminPassword === "ChangeMe123!")) {
  stop([
    "The database is empty, so this build will load the store content and create the admin account.",
    "Set its login first. In Vercel: Settings → Environment Variables, add",
    "  SEED_ADMIN_EMAIL     the email you'll sign in with",
    "  SEED_ADMIN_PASSWORD  at least 8 characters, not the example ChangeMe123!",
    "then Redeploy. They're only used this once; you can change the password in the admin afterwards.",
  ]);
}

// Vercel gets the catalogue, batches and articles only; local builds also get the demo
// customers and orders. SEED_DEMO=true or false overrides either.
const seedDemo = env.SEED_DEMO ?? (onVercel ? "false" : "true");
console.log(`Empty database: seeding the store content${seedDemo === "false" ? "" : " and demo data"}…`);
if (run(["prisma", "db", "seed"], { SEED_DEMO: seedDemo }) !== 0) {
  stop(["Seeding failed (the error is above)."]);
}
