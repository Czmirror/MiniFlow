# APIコンテナの機能試験

対象: [仕様](../../specs/api-container.md)。ローカルDockerのみ。設定とDB URLは架空の値を用い、共有DBへ接続しない。

| ケース | 条件 | 手順と期待結果 | 結果 |
| --- | --- | --- | --- |
| FT1 | AC1 | root contextからimageをbuildし、Prisma生成とAPIコンパイルが成功する | 成功 |
| FT2 | AC2 | image内のnode版・実行UID・通常CMD・tsx不在を確認する | 成功 |
| FT3 | AC3 | ダミー.env・秘密鍵・Git/Harness/test等をcontextへ置き、COPYされないことを確認する | 成功 |
| FT4 | AC4 | 設定不足ならlisten前に終了コード1で停止する | 成功 |
| FT5 | AC4 | 架空の本番設定で起動し、未認証/auth/meが401、未知Hostが403となる | 成功 |

実TLS・ブラウザ・DB接続はこの試験の対象外。DBなしで起動できることとDBを使う業務処理の成功を混同しない。2026-11-23作成。

実施: AI、2026-11-23、Docker Desktop/Linux arm64。詳細と初回失敗・修正は作業結果を参照。

2026-11-27追加: FT6（AC5）は、同じ最終imageのPrisma CLI版、9migration/schemaの存在、非root実行と通常CMDを照合する。結果は成功（AI、2026-11-27、Linux arm64、image 25ec5d2b）。非rootUID1000・読取専用・通信なしで6.19.2が起動し、schemaと9件のmigration、通常CMDを照合した。Prismaの任意peer依存のTypeScriptは同梱される。DB適用は別途個別承認後に行い、同梱確認だけで適用成功としない。

2026-12-04のPrisma7更新の確認は[作業結果](../../work/prisma7-security/result.md)に分けて記録する。

| ケース | 条件 | 手順と期待結果 | 結果 |
| --- | --- | --- | --- |
| FT7 | AC6 | DB URLなしでClient生成・型検査・buildが成功し、生成済みClientとCLI設定が最終imageへ含まれる | 成功 |
| FT8 | AC4/AC6 | 通信を禁止した最終imageでCLI版と設定不足の拒否を確認し、DB書込なしで未認証APIが401となる | 成功 |
| FT9 | AC6 | Node標準の--env-fileで架空URLをCLIへ渡す。通信禁止のimageでmigrate statusが設定不足ではなく到達不能P1001となり、DB書込を行わない | 成功 |

FT9は2026-12-05にAIが既存の検証済みLinux arm64 imageで実施した。DB適用や接続成功の証拠ではない。APIの自動.env読込は追加しない。

2026-12-06追記: 個別承認後にbb9bb2bの本番API imageから、新規tmpfsの専用DBへ既存9migrationを適用して成功した。競合7シナリオ・ページ境界5ケース・23項目E2EとSQL照合も成功。FT7〜FT9のDB非接続確認とは別の実動証拠として、[作業結果](../../work/prisma7-security/result.md)の12月6日節に記録した。試験DBは終了時に破棄済み。
