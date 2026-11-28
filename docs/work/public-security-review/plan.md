# 公開前に依存ライブラリの脆弱性を減らす

公開用の設定を適用する前に、本番依存の既知の脆弱性を確認した。修正済みの同じメジャー系列へ更新し、ログインと承認フローが維持されることを検証する。これは計画案であり、まだ依存を更新していない。更新範囲の承認後に実装する。

## 現状と証拠

2026-11-29、PR33はhead b96086aの必須CI成功、未解決threadなし、reviewの変更要求なし、既存の独立AIレビュー指摘なしを確認してsquash mergeした。mainはd46b5a5。[main CI](https://github.com/Czmirror/MiniFlow/actions/runs/46163351675)も成功。元workspaceのホームページ変更は保護した。新しい作業branchはmainを基点とするcodex/public-security-review。

同じ内容の本番依存に`pnpm audit --prod --registry=https://registry.npmjs.org --json`を実行した。npm公式レジストリへ送ったのは依存の名前とバージョンで、ソースや秘密情報ではない。結果はcritical6/high42/moderate27/low4、12種類のpackageに計79件。これは監査の検出数であり、このアプリで成立する攻撃が79種類あるという意味ではない。[要約](audit-summary.json)に対象版・修正版・advisory URLを保存した。生結果は/private/tmp/miniflow-public-audit-20261129.json。

[Next.jsの応答転送に関するadvisory](https://github.com/advisories/GHSA-pc58-hwjq-p385)、[JWTのアルゴリズム混同に関するadvisory](https://github.com/advisories/GHSA-mvf2-f6gm-w987)、[Fastifyの入力検査に関するadvisory](https://github.com/advisories/GHSA-247c-9743-5963)を参照した。JWTは空の鍵を起動前に拒否し、独自の検証cache/非同期key resolverは設定していない。next/imageの利用も検索では見つからなかった。ただし、これだけで依存の脆弱性が安全に無効化されるとは判断しない。Linux/暗号方式/任意機能など各advisoryの成立条件は個別に整理する。

## 提案する更新範囲

| 対象 | 現行の解決版 | 同じメジャー系列の候補 | 用途 |
| --- | --- | --- | --- |
| Next.js | 15.5.12 | 15.5.29 | Web配信と内部API転送 |
| Fastify | 5.8.2 | 5.12.8 | HTTPと入力検査 |
| @fastify/jwt | 10.0.0 | 10.2.9 | 認証tokenの署名と検証 |
| Prisma / Client | 6.19.2 | 6.19.3 | DB接続と承認後のDB更新 |

npm公式metadataで候補の存在とライセンスを確認した。Next/Fastify/JWTはMIT、PrismaはApache-2.0。新たな有料サービスやライブラリへの置き換えはしない。ClientとCLIの版は一致させる。lifecycle scriptは自動実行せず、既存Client生成だけ明示実行する。

候補のNext15.5.29もPostCSS8.4.31を直接要求しており、上位packageを更新するだけで全検出が消えるとは限らない。間接依存の更新・overrideの要否を再監査で絞る。互換性を変える強制override、メジャー更新、`audit fix --force`はこの計画に含めず、必要なら別途提示する。

1. 既存のpnpm/lockfileで候補へ更新し、依存の増減と解決版を確認する。業務処理やDB schemaは変えない。
2. 本番依存を再監査し、残った検出をpackage・到達経路・成立条件・修正手段ごとに整理する。未解決を隠すignoreや検証緩和はしない。
3. 標準の型検査/415テスト/build/文体/秘密検査、Web/API Docker build、承認済み固定ローカルtmpfs DBで23項目E2Eを確認する。公開先のDB適用は別の個別承認とする。
4. 独立レビュー後に通常PRへまとめる。実Railwayの起動・公開は、依存の未解決リスクと入口制限、無料枠の確認が済むまで行わない。

受け入れ条件は、合意した修正版がlockfileとimageに入り、認証・認可・申請/承認・内部転送が既存試験を通ること、残存検出と判断根拠が追跡できること。依存のsecurity修正であり、業務仕様は変更しないため新しい機能仕様書は作らず、既存の本番設定/APIコンテナ/同一Origin接続の仕様・試験を参照する。

## 現時点の状態

調査と計画保存は完了。依存変更・新しいbuild/E2Eは未実施で、計画承認待ち。今回の監査は標準CIへ追加していない。コンテナOSとbase imageの脆弱性監査、負荷性能、公開先TLSは別途未確認。Railwayは41件の設定が未適用、稼働/公開/実DB適用は未実施。前回の専用Railway DB初期化の個別承認も未確認のまま。
