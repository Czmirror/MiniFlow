/** 本番HTTPが共有するClient。接続先は起動環境から受け、serverの終了hookで解放する。 */
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createPrismaClient } from "./createPrismaClient.js";

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };
export const prisma = globalForPrisma.prisma ?? createPrismaClient(process.env.DATABASE_URL ?? "", ["warn", "error"]);
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
