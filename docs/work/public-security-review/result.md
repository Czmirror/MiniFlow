# 公開前の依存更新の結果

Web配信、認証、HTTP入力検査、DB関連の依存を同じメジャー内の修正版へ更新した。本番依存監査の検出は79件から1件へ減り、criticalは6件から0件になった。残るdeepmerge-tsのhigh1件を解消したとは扱わず、公開は引き続き保留する。通常PRで変更と未確認事項をレビューする。

## 更新内容

Next15.5.29、Fastify5.12.8、@fastify/jwt10.2.9、Prisma/Client6.19.3をlockfileで固定した。既存のcaret指定の方式を保ち、修正版を宣言の下限にも反映した。React・DB schema・migration・認証/認可の業務コードは変えていない。上流による間接依存の増減があり、本番監査の依存数は170から179となった。すべてが新しい直接依存という意味ではない。

Next15.5.29が要求するPostCSS8.4.31と、Prisma config6.19.3が要求するEffect3.21.0は、親と版を限定したoverrideで8.5.23/3.22.1へ変更した。同じメジャー内の修正版で、監査ignoreや強制major更新は追加していない。[計画](plan.md)に根拠と解除条件を置いた。上流packageが自ら修正版を要求する版へ更新するときに再評価する。

## 監査と残件

[更新前](audit-summary.json)はcritical6/high42/moderate27/low4、[更新後](audit-after.json)はhigh1のみ。`pnpm audit --prod --registry=https://registry.npmjs.org --json`は1件残るため終了コード1であり、監査成功や脆弱性ゼロとは報告しない。監査が扱うのは依存の公開advisoryで、OSやコンテナ基底imageの全脆弱性を確認したものではない。

[残存リスクの調査](remaining.md)はPrismaのローカル設定読込とrecursive object graphの条件を照合した。通常JSONやHTTPからの到達を確認したものではなく、完全な非到達証明でもない。deepmerge-ts8への更新や運用CLI分離は今回の承認範囲外として残す。公開環境のDB更新・稼働・課金変更は行っていない。

## 検証結果

Prisma Client6.19.3の生成と型検査が成功した。標準Runnerの並列テストは406成功/9件timeoutで止まり、build/securityはskipした。期待値の不一致や例外ではなく、既存5秒の上限超過だった。実行時のhost負荷平均は30前後で、負荷の影響を疑っているが原因確定とは扱わない。同じ試験を`pnpm test --maxWorkers=1`で実行し、制限時間・test数・検証設定は変更せず33ファイル415件がすべて成功した。FastifyのdisableRequestLogging非推奨警告が出るが、既存のlogging方針を変更せずFastify6への移行課題として記録する。

ライセンスmetadataは主な更新対象についてMIT/Apache-2.0を確認した。pnpm licenses list --prod --jsonはstore indexの欠落で失敗した。実際のstoreの場所がnode_modulesの記録と既定値で異なっていた。既存storeを指定した再実行で一覧生成が成功した。[ライセンス一覧](license-inventory.json)には個人のローカルpathを除いたpackage名・版・分類だけを保存する。これはhostで導入したplatformの一覧で、Linux imageの最終一覧や法的な両立判断ではない。native libvipsのLGPLとcaniuse-liteのCC-BYも含まれる。image内の既存ライセンス文の保持は別途確認する。

lint未整備とCI自動E2E未導入は従来の検証の穴。監査は今回手動で実施し、CIを成功させるためのignoreや必須checkの変更は行わない。将来の監査自動化は、残存検出をどう扱うかを含めて別途計画する。

上流が要求する間接依存にはfast-json-stringify6→7、fastify-plugin6の追加、sharp0.34→0.35なども含まれる。直接採用したNext/Fastify/JWT/Prismaのmajor維持とは区別し、互換性は全体試験とimageのE2Eで確認する。これらに自前のmajor強制overrideは追加していない。

通常buildは負荷分散のため初回を手動中断（130）し、単独再実行では成功した。Web実imageではNext/Reactのライセンス文がstandaloneで省略されていたため、build依存のLICENSE/LICENCE/NOTICE/COPYING系ファイルを元path・内容のまま最終imageへ残すよう組立を修正した。独立レビューの指摘に合わせ、コピー失敗がfind/buildの失敗へ伝わる形に修正した。

API imageはsha256:2597f54154b8019009dd5a97ad3008cbdc2c48ce964e5d4fc1e1b54724b50f9c、Web imageはsha256:14408d70fdc877e42c883cb35a7a2b714560e043d8c63c9f0e5462ff5d9f7cda。対象source revisionはc5f904e。Prisma CLI/Client6.19.3、Fastify5.12.8、JWT10.2.9、Effect3.22.1がAPI imageに入ることを確認した。Webのライセンス文186ファイルはbuild側の元ファイルと内容が一致し、最終imageもpathと内容が一致した。[ライセンス確認](license-evidence.json)。

最終Web image内でもNext15.5.29とPostCSS8.5.23を確認した。[HTTPS応答](http-result.json)はHTML200/no-cache/noindex、静的7件200/immutable、匿名API401/no-store。通常buildのrewritesは空で、Railway向け接続設定が通常buildへ漏れていない。文体検査315ファイル、秘密検査329ファイル、設定検証、差分の空白検査が成功した。

PR34の[GitHub Actions](https://github.com/Czmirror/MiniFlow/actions/runs/46172409070)はd7eef1dで成功した。標準Runnerで型検査、並列415テスト、本番build、文体・秘密検査がすべて成功した。手元の並列timeoutの記録は削除せず、CIでの再現結果と区別する。

## 実ブラウザと実DB

`node tests/e2e/containerWorkflow.mjs /private/tmp/miniflow-e2e-tools /private/tmp/miniflow-security-e2e`で23項目すべて成功した。[ブラウザ結果](e2e-result.json)と[SQL照合](sql-result.json)を保存した。Chrome158.0.8127.37、Playwright1.65.1、固定localhost HTTPS、Railway用内部接続設定を入れたWeb/API Docker、PostgreSQL16の使い捨てtmpfsが対象。既存9migrationと架空4ユーザーを投入した。試験用ツールの置き場にPlaywrightが無い初回は開始前に失敗したため、隔離先へ導入してから実行した。

申請作成、差し戻し、修正・再提出、同じ承認者の最終承認、別チーム拒否、API再起動後の保持、ユーザー管理、所属・ロール反映、無効化、本人情報・言語、パスワード変更・旧セッション失効を確認した。SQLはApproved/version7、判断履歴2件、判断者1人。123件のAPI応答がno-storeで、不足0件。画面例外0件、期待したHTTP拒否16件。承認済みの画面も目視し、本文・2件の履歴・完了案内の表示に崩れは見られなかった。UI変更はなく、新しい設計図は作成していない。

APIのerror/fatalログは0件。既存Fastify警告FSTDEP023は起動ごとに出る。意図したAPI再起動中、復旧待ちの本人情報確認ではWebに一時的なECONNREFUSEDが出る。重複したstack表示を含む24箇所で、24種類の障害という意味ではない。復旧後の状態保持と後続操作は成功した。性能測定、公開先DNS/TLS、複数ブラウザ、実Railwayへの適用は未検証。

## レビューと残課題

独立AIレビューは依存・セキュリティ・ライセンス・文書・試験を照合した。途中の状態表記とコピー失敗の伝播を修正し、再build・内容照合・E2Eを実施した。自己レビューでも業務ロジック、DB定義、認可、検証基準の変更がないことを確認した。PRの自動AIレビューもd7eef1dでは指摘なし。AIレビューは人間の承認とは扱わず、通常PRでHumanReview待ちとする。

残課題はHigh1件と、OS/base imageの監査、公開先の設定・実DB適用・TLS検証、自動E2EのCI連携、既存lint未整備。次はPrisma上流での修正取り込みと運用CLI分離案を比較し、残る依存リスクを処理してから公開設定へ進む。無料枠の条件や実公開の可否を今回変更していない。新migration・public API変更はなし。人が確認するのは残存Highを含むPR差分で、追加の設定作業はこのPRでは依頼しない。

試験終了後に専用Composeを停止・削除し、tmpfsの試験DBとローカルTLS用の鍵・証明書を破棄した。元workspaceの既存変更は触っていない。

最終追記の独立レビューでは検証ファイル数の古い記録を指摘され、最終値315/329へ修正した。その他の追加指摘はなかった。
