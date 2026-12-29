/** 既存の認証と申請操作を提供する業務アプリの入口。 */
import type { Metadata } from "next";
import { MiniFlowApp } from "../../src/components/MiniFlowApp";

export const metadata: Metadata = {
  title: "業務アプリ | MiniFlow",
  robots: { index: false }
};

export default function AppPage() {
  return <MiniFlowApp />;
}
