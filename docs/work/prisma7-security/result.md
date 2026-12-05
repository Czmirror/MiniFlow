# Prisma更新の実施結果

最新の確認は末尾の「2026-12-06: 実DB互換性と本番E2E」を参照する。以下の未実施・承認待ちの記載は、それぞれの日付時点の記録である。

利用者向けの画面や業務機能は変更していない。
公開前の本番依存に残ったHigh脆弱性を解消するため、Prismaを安定7系へ更新した。
実DB試験とE2Eは未実施のため、この変更はまだマージ可能とは判断しない。
使い捨てDBへの投入について、追加承認を確認中である。

## 変更と受け入れ条件

2026-12-04、AIが`codex/prisma7-security`のmain `9be8394`からの未commit差分を検証した。PR34はCI成功・未解決threadなし・変更要求なしを照合して先にmergeした。元workspaceのホームページ作業は変更していない。

| 条件 | 結果と証拠 |
| --- | --- |
| P1 生成・型・build | 成功。Prisma/client/adapter-pgを7.10.1へ揃え、DB URLなしの明示生成、型検査、API/Next.js本番buildが成功した |
| P2 依存監査 | 本番依存271件の監査はCritical/High/Moderate/Low各0件。`audit-prod.json`を参照。deepmerge-tsは上流指定の8.0.2、Effectの限定overrideは3.22.1を維持した |
| P3 既存のデータ契約 | schemaのenum以降が基点と一致し、既存9migrationに差分なし。public API・業務ロジックに変更なし。DB適用は未実施 |
| P4 標準検証と成果物 | 33ファイル415件成功。Runnerの必須5検証（文体、型、test、build、秘密検査）が成功。FT7/FT8も成功。実DB互換性は未確認のためmerge条件は未達 |
| P5 公開の支障 | `blockers.md`へ記録した。公開・課金・cloud設定の変更は実施していない |

標準検証は`NEXT_TELEMETRY_DISABLED=1 node .harness/upstream/scripts/validate.mjs --execute`を実行した。最初の実行では実行中の文書追加を検知してBlockedとなったが、変更を止めて再実行し成功した。結果文書追加後の実行も成功し、入力fingerprintは`ee79a136bf56fe534e480ba51fb742adf66ec1a72f0a57f84ee1407bce74a429`で前後一致した。その後は検証結果と既存の起動手順不足の文書記録だけを更新し、文体・秘密検査を確認した。コード・設定・lockfileは変えていない。検証基準は変更していない。

## コンテナの実動確認

Docker Desktop/Linux arm64、Node22.23.5で確認した。最終imageは`sha256:f382110dd4842576f7c823e04c4c9e4c39bc2eaf4f112dbd55cc541db362829c`。通常CMDは`node dist/main.js`、実行ユーザーはnode（UID1000）である。別architectureは未検証。

- FT7: root contextからbuild成功。Clientを生成して`dist/generated/prisma`へコンパイルし、CLI設定・schema・migrationを同梱した。DBには接続しない。
- FT8: `--network none --read-only --tmpfs /tmp`でCLI版表示が成功した。初回は分離後の依存にschema engineが不足して失敗したため、`/out`内でも生成を明示して修正・再buildした。生成TSは実行せず、コンパイル済みdistを使う。
- URLなしの`migrate status`は設定不足で終了コード1となった。DB更新コマンドは実行していない。
- 同じ最終imageで、到達不能な架空URLを指定し、実HTTPの未認証`/auth/me`が401・Cache-Controlがno-store、HTTP注入試験の未知Hostが403となった。実DBへの接続成功の証拠ではない。
- 必須設定なしの通常CMDはJWT_SECRET不足でlisten前に終了コード1となった。秘密の実値は使っていない。

既存のFastify警告FSTDEP023（disableRequestLoggingの将来廃止）は出力された。今回のPrisma更新では変更していない。errorの隠蔽や監査のignoreは追加していない。

## レビューと未完了

自己レビューではCLI設定とClient組立の責務を分離し、API・管理CLI・隔離試験で同じfactoryを使うことを確認した。生成コードはGit/Docker入力から除外する。接続timeoutは旧Prismaと同じ5秒を明示し、証明書検証を無効化していない。CLIの専用コンテナ分離は別段階であり、今回は実装していない。

別のAIによる独立レビューはSecurity/Data/Tests/Docs and commentsの観点で確定不具合なし。Dockerのengine修正も追加レビュー済み。ただし、実DBの競合エラー変換、transaction rollback、日時・ページ境界、接続/TLSを確認しないとmerge条件を満たさないという指摘を残す。AIレビューは人間の確認ではない。

全依存監査にはCritical2/Moderate3/Low1がある（`audit-all.json`）。対象のVitest3.2.7、tinypool1.1.1、esbuild0.27.3は基点lockfileにも存在する。本番監査0件と分けて記録し、閾値を緩和しない。修正にはテスト基盤の別のメジャー更新計画が必要であり、このPRでは実装しない。

実DBの競合・ページング試験と23項目E2Eは今回のDB非変更の承認に含まれず未実施。使い捨てDBに限定した追加承認を会話で質問中である。既存のDB・公開先へは書き込まない。承認後は隔離先・空のDB・既存9migrationを照合し、競合試験と実ブラウザE2E、保存状態を確認する必要がある。人間による画面確認は今回なし。Unity/Godot向けRuntime verificationは対象stack外である。

状態は実DB互換性の確認待ち（Blocked）。通常PRで差分を共有しても、DB試験の証拠が揃うまでmergeしない。次の優先項目はこの互換性確認で、その後はログイン試行制限とデモデータ復旧を別のレビュー可能な変更として扱う。

## 2026-12-05: 開発用ツールの脆弱性を修正

利用者の業務機能や画面は変更していない。人間の追加承認に基づきVitestを4.1.12へ更新し、開発用ツールのCritical2件とModerate3件を解消した。Prisma CLIの接続設定について、PR35のレビュー指摘に対応して手順を修正した。実DB互換性確認は引き続き承認待ちであり、merge・公開は行わない。

対象はhead094dbb2からの追加差分。Vitest本体と関連する間接依存だけを入れ替え、testファイル、期待値、除外設定、監査閾値、既存CI/Profileは変更していない。旧tinypool依存はlockfileから除去された。公式移行ガイドとnpm metadataを確認し、5系まで上げず、承認された修正済み4.1.12に固定した。Vite7.3.7とローカル試験API用vite-node3.2.4は維持した。

| 条件 | 結果と証拠 |
| --- | --- |
| V1 依存更新 | 成功。自動lifecycleを止めたpnpm installでVitest4.1.12へ更新。全依存は371件から367件へ減少し、本番271件は維持 |
| V2 既存検証 | pnpm testで33ファイル415件成功。pnpm typecheck、pnpm build、文体・秘密検査も成功。testソースとVitest設定に差分なし。lintは既存の未整備のため未実施 |
| V3 監査 | 本番は全重大度0件。全依存はCritical/High/Moderate0件、Low1件。監査は全依存側が終了コード1であり、成功扱いにしない。audit-prod-20261205.json / audit-all-20261205.jsonを参照 |
| V4 CLI手順 | README/runbookにNode標準の--env-fileと既存プロセス環境変数の優先を明記。FT9成功。新しいdotenv依存・自動読込は追加していない |

FT9では前日の最終image `f382110d`を非root・読取専用・通信禁止で使い、架空URLだけの一時envfileを読取専用mountした。`node --env-file=/tmp/fixture.env node_modules/prisma/build/index.js migrate status`はschema/configを読み、架空接続先127.0.0.1:1に対してP1001・終了コード1となった。設定不足との違いを確認しただけで、migration適用・DB投入は実施していない。imageのコードと本番依存は今回変えていないため再buildしていない。

残るLowはesbuild0.27.3のWindows開発serverでの任意ファイル読取で、修正は0.28.1以上。今回のmacOS検証や公開予定のLinuxで攻撃成立を確認したという意味ではない。開発serverを公開せず、上流の追随と更新は別の限定した変更で扱う。npm監査はOS/base imageを含まない。既存Fastify FSTDEP023警告は残り、監査実行時にはpnpmのDEP0169警告も出た。

自己レビューではV1〜V4とlockfileを照合した。新たな関数や層は追加せず、ORMの組立・CLI・業務処理の責務は維持した。今回の手順修正に実際の秘密ファイルは使っていない。人間による画面確認と実DB/E2Eは未実施。次の優先項目は引き続き実DB互換性確認である。

別のAIによる独立追加レビューはSecurity/Tests/Docs and commentsで確定不具合なし。manifest/lockの一致、tinypoolの除去、vite-nodeの維持、試験・基準の不変更、CLIの実行directoryを照合した。AIレビューは人間の承認ではない。今回のローカル検証はProfileの計画を確認して各必須項目を個別に実行し、Runner一括実行の成功とは表現しない。GitHub CIはpush後の対象headで別途確認する。

公式根拠: [Vitest4移行](https://v4.vitest.dev/guide/migration.html)、[tinypoolのCritical](https://github.com/advisories/GHSA-85c8-ppgw-ccpr)、[Vitestの修正対象](https://github.com/advisories/GHSA-qxg6-89mg-rqv8)、[Prisma7の環境変数](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7#environment-variables)。元の検証時の記録は上に残し、12月4日の監査を今回の最新結果へ書き換えていない。

## 2026-12-06: 実DB互換性と本番E2E

更新後のPrismaでも、競合を拒否し、承認状態と履歴を正しく保持することを実DBで確認した。
本番Web/APIを通す23項目E2Eも成功し、DB互換性を理由にしたマージ保留は解消した。
公開先の設定・デプロイ・課金は変更していない。
最終の証拠追加後のCIとレビュー結果はPR35に記録し、確認後に条件付きマージの承認を適用する。

承認の出典と対象はplan.mdのD1〜D4。AIがbb9bb2bのコード・lockfileで実行した。今回の追加差分は計画・結果・監査・証拠の記録だけで、製品コード・試験の期待値・新migration・依存・CI/Profileには変更がない。元workspaceの未commit変更は保護した。

| 条件 | 結果と証拠 |
| --- | --- |
| D1 保存競合とページ境界 | 専用tmpfs PostgreSQL16の2つの空DBへ既存9migrationを適用。既存scriptで競合/rollback7シナリオと0/20/21/40/41件の5境界が成功。db-checks-20261206.txtを参照 |
| D2 本番成果物と初期化 | bb9bb2bからWeb/API imageをbuild。空のpublic schemaを確認し、本番API imageのCLIから既存9migrationを適用した。固定DBだけを対象とする既存seedで架空4ユーザーを投入した |
| D3 ブラウザとSQL | Playwright1.65.1/Chrome158.0.8127.108の新規profileで23項目すべて成功。API応答123件のno-store不足0、画面例外0、予期しないHTTP拒否0。e2e-20261206.jsonとsql-20261206.jsonを参照 |
| D4 終了と残件 | 今回の2種類の試験環境を停止・削除し、tmpfs DBと一時TLS鍵/証明書を破棄。固定4portの待受と今回のCompose container残存なしを確認した。最終CI・レビューは記録追加後に確認する |

API imageは`sha256:507de885f88525b3b6821e2ff8d9bd181ba6dcf79449575df02cac854db98108`、Web imageは`sha256:9d81626c4cadbef87e840836693f947ad77d82464f497c5f05c684869a7da2e3`。Linux arm64/Node22の本番イメージとPostgreSQL16、ローカルだけの自己署名HTTPSで実行した。Railwayの内部名は既存overrideでローカル再現し、Web→API→DBの経路を使った。実Railwayへは接続していない。

申請・理由付き差し戻し・修正再提出・同じ承認者による最終承認、別チームの拒否、API再起動後の保持、管理者の作成/所属・role変更/無効化、本人情報・日英切替・password変更と旧セッション失効を確認した。承認済みの画像もAIが目視し、本文・2件の履歴・完了案内の表示を確認した。UIは変更せず、新たな画面設計図は作成していない。人間による画面確認は未実施である。

SQLを固定queryで取得し、Approved/version7/判断2件/判断者1人、users5/requests1/approvals2、適用済みmigration9件、本人language=ja/sessionVersion1をassertした。実データやpasswordHash・Cookie値は取得・保存していない。

APIのerror/fatalログは0件。意図した拒否は401×9/403×4/400×3で、対応するconsole出力は16件。API warningはoperation rejectedが5件、既存FSTDEP023が起動2回分。意図したAPI再起動中のWeb接続拒否はstack内の重複も含むECONNREFUSED表記が18箇所あり、復旧後の本人情報取得・承認状態・履歴保持は成功した。試験自体の失敗や再試行はなかった。

12月6日の再監査も本番271依存は全重大度0件、全367依存はLow1件のみで、全依存側の終了コード1を成功扱いにはしていない。日付付きのaudit JSONに保存した。残るLow、OS/base imageの監査、公開先の信頼済みTLS・接続プール規模/性能、ログイン試行制限、デモ復旧などはblockers.mdに維持する。今回のDB試験や23項目を標準CIの415件と混同しない。

自己レビューでは、試験guard・新規空DB・既存9migration・最終SQLの対応、秘密を含まないJSON、試験終了を照合した。既存のClient組立・CLI・usecase/repositoryの責務は変更せず、試験の緩和もない。従来のマージ阻害要因だった実DB互換性の不足は今回の証拠で補った。公開先の確認を済ませたという意味ではない。

独立AIレビューはSecurity/Data/Tests/Docs and commentsで証拠の整合を確認し、コード・互換性のマージ阻害事項なし。blockers.mdに残っていた「実DB互換性は別途必要」という古い記載の低重要度指摘を受け、公開DBのTLS・接続条件とOS監査が残るという記載へ修正した。最終headのCIと未解決threadはpush後に別途確認する。AIレビューを人間の受け入れとして扱わない。
