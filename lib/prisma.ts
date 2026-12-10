import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

async function createPrismaClient(): Promise<PrismaClient> {
  const provider = process.env.DB_PROVIDER ?? "supabase";

  if (provider === "amplify") {
    const { createDatabaseConnector } = await import("@aws-amplifygen3/db-js");
    const connector = createDatabaseConnector();
    const adapter = new PrismaPg(await connector.pgConfig());
    return new PrismaClient({ adapter });
  }

  if (provider !== "supabase") {
    throw new Error('DB_PROVIDER must be "supabase" or "amplify"');
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

const prismaCache = (process.env.NODE_ENV === "production" ? {} : globalThis) as {
  prismaClientPromise?: Promise<PrismaClient>;
};

export function getPrisma(): Promise<PrismaClient> {
  prismaCache.prismaClientPromise ??= createPrismaClient().catch((error: unknown) => {
    delete prismaCache.prismaClientPromise;
    throw error;
  });
  return prismaCache.prismaClientPromise;
}
