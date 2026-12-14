import { PrismaClient, Prisma } from "@prisma/client";
const g = globalThis as typeof globalThis & { client?: PrismaClient };
export const db = (g.client ??= new PrismaClient());
export const demo =
  process.env.DEMO_MODE === "true" ||
  (!process.env.DATABASE_URL && process.env.NODE_ENV === "development");
export async function enqueue() {
  await db.scan.updateMany({
    where: {
      active: "global",
      heartbeat: { lt: new Date(Date.now() - 300000) },
    },
    data: { active: null, result: "Worker timed out" },
  });
  try {
    await db.scan.create({ data: { result: "Queued" } });
    return true;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return false;
    throw e;
  }
}
