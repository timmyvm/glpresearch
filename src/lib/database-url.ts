// Where the Postgres connection strings come from. Used by the app (src/lib/db.ts), the Prisma CLI
// (prisma.config.ts), the seed and the build's database setup (scripts/prepare-db.mts).
//
// DATABASE_URL wins. The Vercel database integrations name their URLs differently: Neon sets
// DATABASE_URL and DATABASE_URL_UNPOOLED, Supabase sets POSTGRES_PRISMA_URL and
// POSTGRES_URL_NON_POOLING. So both work without renaming anything.

/** The URL the site queries through: the pooled one, when the host has a pooler. */
export function databaseUrl(): string | undefined {
  const env = process.env;
  return env.DATABASE_URL || env.POSTGRES_PRISMA_URL || env.POSTGRES_URL || undefined;
}

/** The direct (unpooled) URL, for schema changes and seeding. The same as databaseUrl() when there's no pooler. */
export function directDatabaseUrl(): string | undefined {
  const env = process.env;
  return env.DIRECT_URL || env.DATABASE_URL_UNPOOLED || env.POSTGRES_URL_NON_POOLING || databaseUrl();
}
