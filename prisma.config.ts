// Prisma CLI configuration (`prisma generate`, `db push`, `db seed`, `studio`).
import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";
import { directDatabaseUrl } from "./src/lib/database-url";

// Prisma 7 doesn't read .env files. Read .env.local and .env like Next does; variables already set
// (on Vercel, all of them) win. The seed runs as a child of the CLI, so it gets them too.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Schema changes go over the direct connection when DATABASE_URL is a pooler (DIRECT_URL, or
    // what the Vercel integrations set). `prisma generate` doesn't connect, so it runs without one.
    url: directDatabaseUrl() ?? "",
  },
});
