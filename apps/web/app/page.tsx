/** 公開トップページのメタ情報と表示を組み立てる。 */
import type { Metadata } from "next";
import { PublicHomepage } from "../src/components/PublicHomepage";

export const metadata: Metadata = {
  title: "MiniFlow | チームの申請・承認ワークフロー",
  description: "申請内容、現在の状態、承認履歴。チームの申請と承認をひとつの画面で確認できます。"
};

export default function HomePage() {
  return <PublicHomepage />;
}
