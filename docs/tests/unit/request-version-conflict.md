# P0-1 単体試験

2026-12-27 承認済み。[仕様](../../specs/request-version-conflict.md) / [計画](../../work/request-version-conflict/plan.md) / [実施結果](../../work/request-version-conflict/result.md)

| ID | 対象・対応先 | 観点・入力 | 期待結果 |
| --- | --- | --- | --- |
| UT1 | toRequestDto / requestApi | 作成・一覧・詳細・更新で0と正の版、応答に版なし | 正しい版を返す。欠けた場合は補完せず次の書込を止める |
| UT2 | HTTP schema / ConflictResponses | 必須・範囲の両端と外側・型違い、未知項目、PATCHの項目不足、理由の省略 | 仕様の条件表どおり。未知項目で版や本人を変更できない。違反時は書込なし |
| UT3 | 6 usecase / 権限関数 | 認可・版・業務状態がそれぞれ異なる場合、版上限 | 順序どおりの例外。古い版で遷移・履歴生成・保存を呼ばない。最大値から加算しない |
| UT4 | RequestVersions / PrismaRequestRepository | 通常更新・決裁の条件不一致、履歴失敗、別のDB障害 | idと版の条件・加算を確認。更新不一致だけ版競合とし他の障害を隠さない |
| UT5 | apiTransport / requestApi | 同じ409の別コード、壊れた応答、401、通信断、版0の6操作 | statusとcodeの両方で区別。本文の文字列に依存しない。失効処理・CSRF維持 |
| UT6 | RequestEditor / CurrentRequestDetail | 同文別版、一覧更新、競合、再取得失敗、再編集、再競合、破棄、認証世代変更 | 入力・比較先・編集基準が混ざらない。古い応答無効。参照だけ残る場合も未保存扱い |
| UT7 | RequestCreation / 編集後提出処理 | 前段の成否、直後の別更新、二重押下、画面切替、提出だけ失敗 | IDと版を組にして渡す。部分成功・未確認を区別。不要な後続通信なし |

HTTP試験ではメモリ保存先を版の比較・加算に対応させ、DBの原子性は代役で証明せずFT6で確かめる。
全ACに機能試験あり。既存の状態遷移・認証試験を削らない。対象外は本番データ、ブラウザ終了後の復元、外部公開。
