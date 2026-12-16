/** API・管理CLI・隔離DB試験が使うPrismaの組立。接続先は呼出側が選び、接続の終了も呼出側が所有する。 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";

/** 指定したPostgreSQLのClientを生成する。接続はqueryまで遅延し、終了時は$disconnectを呼ぶ。 */
export function createPrismaClient(connectionString: string, log: Array<"warn" | "error"> = []) {
  // pgの既定の無期限待機を避け、Prisma 6の接続timeoutと同じ5秒を維持する。
  const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 });
  return new PrismaClient({ adapter, log });
}
