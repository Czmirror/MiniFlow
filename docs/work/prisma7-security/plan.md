# 公開前のPrisma更新

既知のdeepmerge-ts High検出を修正し、サポート対象の安定Prisma 7系へ移る。2026-12-04の会話で、第1段階のローカル実装・DBを変更しない検証・レビューが承認された。続く「prは問題なければマージ」で通常PRのpushと条件付きmergeも承認された。公開環境のDB、デプロイ、課金変更は含まない。

## 基点と範囲

PR34はhead8074445のCI成功、未解決threadなし、変更要求なし、独立レビュー済み最終差分を確認しmergeした。基点はmain9be8394。元workspaceのホームページ作業は変更しない。専用branchはcodex/prisma7-security。

- P1: prisma/client/adapter-pg7.10.1で生成・型検査・本番buildが通る。公式npmのApache-2.0、Node要件を確認済み。自動lifecycle scriptは実行せずClient生成だけ明示する。Prisma CLIのnative engineは既存と同じ公式配布経路から取得する。
- P2: deepmerge-ts8.0.2を上流指定で採用する。Effectの限定overrideはconfig7.10.1へ追随して3.22.1を維持する。監査ignoreや重大度閾値は変更しない。npm公式監査へ依存名・版を送り、ソース・秘密は送らない。
- P3: schemaのモデル・関連・既存9migration、public API、業務ロジックは維持する。Client生成先、Prisma CLI設定、アダプターの組立だけを更新する。通常起動/buildでDBを書き換えない。
- P4: 既存415テスト・型検査・build・文体・秘密検査を実施する。APIイメージのCLIと生成物を確認する。DB試験と23項目E2Eは今回の「DBを変更しない」承認の対象外で、未実施を成功として扱わない。重要なDB互換性の証拠が足りなければ新PRをmergeしない。
- P5: 公開の支障をblockers.mdへ分類し、実施結果はresult.mdへ記録する。

## 実装の責務

prisma.config.tsはCLIのschema/migration位置と環境からの接続設定を持つ。DB URLが無い生成時には接続しない。createPrismaClientはAPI・管理CLI・隔離DB試験が共有するアダプターの組立で、接続先の判断と終了は呼出側に残す。Prisma 6で5秒だった接続timeoutは5000msへ明示し、証明書検証を無効化しない。pgのプール既定値と旧Prismaの差は実DB確認の対象とする。

```mermaid
flowchart LR
  API[API起動環境] --> Factory[createPrismaClient]
  CLI[管理CLIの実行環境] --> Factory
  Test[隔離試験が指定する接続先] --> Factory
  Factory --> Adapter[PrismaPg]
  Adapter --> DB[(指定PostgreSQL)]
```

既存のClient構築箇所を検索し、保存repositoryの型参照、管理CLI、隔離試験の生成処理を移す。旧@prisma/client importとdatasourceUrlは残さない。domain/applicationはORMへ依存させない。生成物はGitとDocker入力から除外し、build中に明示生成する。CLI分離は第2段階のため今回に混ぜない。

既存APIコンテナ仕様を更新し、設定と成果物の確認を追加する。依存更新そのものに新機能仕様書は作らない。テーブルを変えないためmigrationも作らない。

## リスクと検証の穴

Prisma 7のアダプターで接続プール・timeout・SQLエラーの扱いが変わり得る。単体テストは実DB互換性の証拠ではない。使い捨てDBの承認後に競合7シナリオと23項目E2Eを行い、保存状態をSQL照合する必要がある。失敗時はこのbranchの差分を修正し、実DBを巻き戻さない。

既存Profileはlint未整備、監査と実DB/E2EのCI登録なし。今回は手動監査を追加し、CI基準を変更しない。ルールと確認対象はP1〜P5で追跡する。自動検証と責務/コメントの意味レビューを分ける。
