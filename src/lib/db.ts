import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { databaseUrl } from "./database-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // Prisma 7 connects through node-postgres. Its pool waits forever for a connection by default;
  // Prisma 6 gave up after 5 seconds, so an unreachable database fails the request instead of hanging.
  const adapter = new PrismaPg({ connectionString: databaseUrl(), connectionTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
