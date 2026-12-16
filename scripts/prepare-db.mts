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
//
// Runs with tsx, because the Prisma client it checks the database with is generated as TypeScript.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { databaseUrl, directDatabaseUrl } from "../src/lib/database-url";

// Local builds read .env.local and .env, like Next does. Variables already set win,
// and on Vercel they are all set by the project, so nothing is read from disk there.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const env = process.env;
const onVercel = Boolean(env.VERCEL);

// The site queries through `url`; schema changes and seeding go over the direct (unpooled)
// connection. See src/lib/database-url.ts for the variable names the Vercel integrations set.
const url = databaseUrl();

function stop(lines: string[]): never {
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

const directUrl = directDatabaseUrl() ?? url;

// Prisma 7 connects through node-postgres, which takes postgres:// URLs only: not the SQLite
// file: URL the site used before, and not prisma+postgres:// (Accelerate) URLs.
for (const value of new Set([url, directUrl])) {
  if (!/^postgres(ql)?:\/\//.test(value)) {
    stop([
      `The database URL must be a Postgres connection string (postgresql://…), not "${value.split(":")[0]}:".`,
      value.startsWith("prisma+")
        ? "Prisma Accelerate URLs don't work with Prisma 7's Postgres driver: use the database's direct postgres:// connection string."
        : "The site moved from a local SQLite file to Postgres so it can run on Vercel.",
    ]);
  }
}

if (env.SKIP_DB_SETUP) {
  console.log("SKIP_DB_SETUP is set: leaving the database schema and content as they are.");
  process.exit(0);
}

// The Prisma CLI (prisma.config.ts) and the seed pick the direct URL themselves.
const run = (args: string[], extraEnv: Record<string, string> = {}) =>
  spawnSync("npx", ["--no-install", ...args], {
    stdio: "inherit",
    env: { ...env, ...extraEnv },
    shell: process.platform === "win32",
  }).status;

console.log("Syncing the database schema…");
if (run(["prisma", "db", "push"]) !== 0) {
  stop([
    "Couldn't update the database schema (Prisma's message is above).",
    "If it couldn't reach the database, check the connection string and that the database is running.",
    "If the change would delete data, apply it on purpose from your own machine with",
    "`npx prisma db push --accept-data-loss` once you're sure, then deploy again.",
  ]);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: directUrl }) });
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
