/** Prisma CLIが読むschemaと接続設定。生成時はDB接続を要求せず、DB操作時だけ環境からURLを受け取る。 */
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL }
});
