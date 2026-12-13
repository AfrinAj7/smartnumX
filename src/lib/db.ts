import { PrismaClient } from "@prisma/client";

const SLOW_QUERY_THRESHOLD_MS = 200;

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaSlowQueryHooked?: boolean;
};

function createPrismaClient() {
  return new PrismaClient({
    log: [
      { emit: "event", level: "query" },
      ...(process.env.NODE_ENV === "development"
        ? (["warn", "error"] as const)
        : (["error"] as const)),
    ],
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (!globalForPrisma.prismaSlowQueryHooked) {
  db.$on("query" as never, (e: { duration?: number; query?: string }) => {
    const duration = e?.duration ?? 0;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      const compactQuery = (e?.query ?? "").replace(/\s+/g, " ").slice(0, 180);
      console.warn(`[SLOW QUERY ${duration}ms] ${compactQuery}`);
    }
  });
  globalForPrisma.prismaSlowQueryHooked = true;
}

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
