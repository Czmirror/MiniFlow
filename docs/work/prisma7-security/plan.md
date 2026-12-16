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

## 2026-12-05の追加範囲

同日の会話で、開発用Vitestを3.2.7から4.1.12へ更新し、既存415件・型検査・build・本番/全依存監査まで進める計画を提示した。人間から「Vitest 4への更新と検証を進める」と回答を得た。DB、公開環境、試験の削除、監査基準の緩和は承認範囲に含まない。公式npmへ依存名・版を送るが、ソース・秘密は送らない。

- V1: rootの開発用Vitestだけを修正確認済みの4.1.12に固定する。公式npmでMIT・Node22対応・install用lifecycleなしを確認した。実際に入る間接依存と既知リスクはlockfileと監査で再確認する。最新版への無制限更新やtinypoolだけの強制overrideは行わない。
- V2: 既存の試験内容と33ファイル415件を維持して実行し、型・本番build・文体・秘密検査を行う。互換修正が必要なら試験の期待値を弱めず、既存契約に沿ったものに限定する。公開API・DB・画面は変更しない。Vitestは実行基盤、各testは既存契約の検証という責務を保つ。
- V3: 本番/全依存監査を両方実行し、Critical2件とVitest関連Moderateの消失を確認する。他の検出を無視せず残件として記録する。監査やE2Eを標準CIへ追加する変更は今回に混ぜない。
- V4: PR35に追加されたCLIの.env読込に関するP2指摘を、Node標準の明示的な`--env-file`を使う手順で修正する。新しいdotenv依存や自動ファイル読込は追加しない。架空URLの一時fixtureと通信禁止のimageでCLI設定の読込だけ確認する。DB更新はしない。

依存更新と既存手順の修正なので新たな機能仕様書は作らず、既存のAPIコンテナ試験と作業結果へ確認を追記する。テストロジックが変わらなければ形式だけの単体testは追加しない。既存のvite-nodeはローカル試験API用の別入口であり、今回のVitest更新で不要になると推測して削除しない。

同じ公開前の依存対策なので別PRを増やさず、既存PR35のbranchへ追加する。基点とremoteのheadは094dbb2で一致し、mainは9be8394から更新なし。元workspaceの未commit変更は保護する。追加のDB承認と実DB試験がない限り、P4のマージ保留を維持する。

## 2026-12-06の実DB確認

前の完了報告で「次は専用の使い捨てDBで互換性を確認。このDBへの投入だけ追加承認待ち」と提示し、人間から「次進めてください」と指示を得た。この回答を、提示した専用の使い捨てDBへの投入・試験・終了時破棄の承認として扱う。既存DB・Railway・課金変更には広げない。PRの条件付きmergeは以前の会話の承認を引き継ぐ。

- D1: bb9bb2bの既存競合7シナリオとページ境界0/20/21/40/41件を、今回新規のtmpfs PostgreSQL16だけで確認する。専用container miniflow-prisma7-dbcheck-20261206、loopback55459、DB miniflow_stage3_test / miniflow_pagination_checkと各試験専用roleを使う。既存9migrationだけを適用し、既存DB・volumeをresetしない。schemaはpublic、投入は既存scriptの架空fixtureだけである。
- D2: 既存container.compose.ymlとrailway.compose.ymlを使い、今回空から作るminiflow-container-e2eだけで既存9migrationと架空4ユーザーを投入する。DBはloopback55449・miniflow_container_test・tmpfs、Webは43152、試験TLS入口は43150。管理操作は架空ユーザー1件を追加する。既存project/portが使われていれば操作せず原因を調べる。
- D3: 既存23項目E2EをChromeの新規profileで実行し、SQLでApproved/version7/判断2件/承認者1人、本人設定・管理変更を照合する。Playwright1.65.1は専用一時directoryへ公式npmから取得し、lifecycle・audit・fundを止める。新たなブラウザbinaryは入れず、固定localhost以外の通信をdriverで拒否する。試験用自己署名証明書だけを一時作成し、OSや個人profileの信頼設定を変更しない。
- D4: 終了時に今回作成したcontainer/projectだけを停止・削除し、tmpfs DBと試験証明書を破棄する。成功時は証拠と公開前の残課題を更新し、独立レビュー・CI・未解決threadを確認後、PR35をmergeする。失敗時は原因を調べ、互換性を直して検証するまでmergeしない。

新機能やmigrationを追加しないため仕様書は新設せず、既存試験仕様を参照する。試験中は今回の一時DBだけを専有し、lock・停止の影響は試験内に限定する。復旧は同じ空のtmpfsからの再作成で、既存データの削除やrollbackは行わない。実公開先のTLS・接続プール規模・性能は別確認である。
