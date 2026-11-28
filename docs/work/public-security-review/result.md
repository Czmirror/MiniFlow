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

通常の本番buildも成功した。最初のbuildは高負荷のため自分の処理を中断し、後で単独再実行した記録を区別する。API imageはsha256:2597f54154b8019009dd5a97ad3008cbdc2c48ce964e5d4fc1e1b54724b50f9c、Web imageはsha256:14408d70fdc877e42c883cb35a7a2b714560e043d8c63c9f0e5462ff5d9f7cda。対象source revisionはc5f904e。Prisma CLI/Client6.19.3、Fastify5.12.8、JWT10.2.9、Effect3.22.1がAPI imageに入ることを確認した。Webのライセンス文186ファイルはbuild側の元ファイルと内容が一致し、最終imageもpathと内容が一致した。[ライセンス確認](license-evidence.json)。
