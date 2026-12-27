# P0-1 古い画面からの上書き防止

2026-12-27 / **実装承認済み**。会話で3点の推奨案と比較画面の方向性が承認された。関連Issueの指定なし。

**守るのは先に保存した内容と、後から保存しようとした人の入力の両方。**
画面で確認した申請の版を更新時に送り、現在の版と違ったら保存しない。競合した画面では、入力を残して最新版と見比べられるようにする。

要件・TC01/10はPR #36の `docs/ROADMAP.md` に由来。[仕様 AC1〜8](../../specs/request-version-conflict.md) / [試験・実施結果](result.md) / [番号付き設計図](blueprint.html)

## 変更前の問題（102ca63）

タブAとBがともに版3の下書きを開く。Aが「3台」と保存し、版4になる。その後Bが古い「2台」を送る。
変更前のAPIはBの操作を受けた時点の版4を読み、版4を条件に書くため、この順番ではBの入力が通り得る。
変更前の仕様では対象外だった。コードから追った結果であり、今回の実DBでの再現報告ではない。

- [toRequestDto](../../../apps/api/src/presentation/http/mappers/toRequestDto.ts) は版を返さず、[requestApi](../../../apps/web/src/lib/requestApi.ts) も送らない。
- [routes/requests](../../../apps/api/src/presentation/http/routes/requests.ts) と [UpdateRequest](../../../apps/api/src/application/requests/UpdateRequest.ts) が別々に取得する。最初の読取だけで版を確認しても、2回目の読取で新しい版に置き換わる余地がある。
- [PrismaRequestRepository](../../../apps/api/src/infrastructure/repositories/PrismaRequestRepository.ts) は取得以降の競合を既に防ぐ。更新条件は申請IDと版、成功時にだけ版を進める。決裁は履歴も同一トランザクション。ここは残す。
- [既存試験](../../../tests/integration/requestConcurrency.integration.ts) は2操作の読取を揃える。今回足すのは**先の保存が終わった後**に古い画面から操作する試験。

## 承認された3点

| 論点 | 推奨案 | 別案と影響 |
| --- | --- | --- |
| 対象 | 編集・提出・承認・却下・修正・削除の全6操作で必須。新規作成は不要 | 編集だけなら小さいが、差し戻し前の画面から再提出後の別内容を承認できてしまう |
| 渡し方 | 応答の version を JSON の expectedVersion として返送。欠落400、不一致409。Web・APIを同じ変更で切り替える | HTTPヘッダーの ETag / If-Match でも可能。詳細と各操作のURLが違い、各応答のヘッダー、条件判定、失敗時の契約が増える。省略可だと旧画面が保護を回避するため不可 |
| 競合時 | 最新版を別に読み、入力を参照しながら必要な箇所を手動反映。明示保存まで書かない | 再読み込みだけでは未保存入力が消える。新しい版を付けて再送するだけでは先の保存を消す。自動統合は判断基準が必要なので見送る |

版は時刻や決裁回数ではない。同じ内容や状態に戻っても版は進む。APIが受け取るのは「見た版」であり「保存後の版」ではない。
範囲は既存のDB列で表せる非負整数を提案する。上限到達時は更新を停止し、より広い型への移行は別途判断する。
版は権限や実際に読んだことの証明ではない。公開するのは申請の版だけで、認証の sessionVersion は公開しない。

## どこで何を確かめるか

~~~mermaid
sequenceDiagram
    participant W as 画面B
    participant H as HTTP
    participant U as 更新ユースケース
    participant D as 保存先
    W->>H: 詳細を開く
    H-->>W: 本文と版3
    Note over W,D: Aが先に保存した場合は既に版4
    W->>H: 編集内容と expectedVersion 3
    H->>U: 入力検証・認証・CSRF確認済みの要求
    U->>D: 対象を取得
    D-->>U: 申請と現在の版
    alt 不在または操作権限なし
        U-->>H: 404 または 403 相当の結果
    else 画面の版と不一致
        U-->>H: 版競合・書込なし
    else 版が一致
        U->>U: 状態遷移の可否を確認
        opt 操作可能な状態
            U->>D: IDと同じ版を条件に更新
            D-->>U: 保存後の申請 または 先行更新で不一致
        end
        U-->>H: 成功・版競合・状態違反のいずれか
    end
    H-->>W: 成功時は保存後の版、拒否時はエラーコード
    opt 版競合だけ
        W->>H: 入力を保持して詳細を再取得
        H-->>W: 再認可した最新版と履歴 または 取得失敗
    end
~~~

**1回目は画面からAPIまで、2回目はAPIの読取からDB保存まで**を守る。照合した申請そのものに操作を適用し、再読取した版で救済しない。
経路の確認：通常・競合 FT1/3/6、権限 FT4、再取得 FT2/8、入力 UT1〜4。決裁履歴の追加は既存の同一トランザクションを変更しない。テーブル変更はなくER図の変更も不要。

~~~mermaid
flowchart LR
    W[未信頼のブラウザ入力] --> H[HTTP 構造と認証とCSRF]
    H --> U[対象とチームと操作権限を照合]
    U --> V[版の一致]
    V --> R[Request 業務ルール]
    R --> D[Prisma 条件付き更新]
    D --> P[(PostgreSQL)]
    P --> M[認可済みの応答に必要な項目だけ]
    M --> W
~~~

申請本文・理由・手元の入力は業務情報。比較用の入力は同じ画面のメモリだけ。URL、ログ、ブラウザ保存領域、外部サービスにコピーしない。
入力・保存済み本文は文字列として描画し、HTMLに変換しない。認可は毎回サーバーで判定し、失敗から他チームの版を推測できないようにする。
既存の no-store と操作イベントの項目制限を維持する。境界試験 FT4/8、UT2/5。

## 申請詳細の操作

~~~mermaid
stateDiagram-v2
    [*] --> Detail: 詳細取得
    Detail --> Sending: 操作を確定
    Sending --> Detail: 成功を反映
    Sending --> Detail: 入力不備や状態違反で入力保持
    Sending --> Checking: 版競合
    Sending --> Unconfirmed: 応答不明
    Unconfirmed --> Checking: 状態を確認
    Checking --> Failed: 取得失敗
    Failed --> Checking: 読取だけ再試行
    Checking --> Missing: 対象なし
    Checking --> Compare: 最新版を取得
    Compare --> Editing: 編集可能な下書きで再編集を選ぶ
    Editing --> Sending: 手で反映し明示保存
    Compare --> Confirm: 入力を破棄
    Confirm --> Compare: キャンセル
    Confirm --> Detail: 破棄を確定
    Compare --> Detail: 未保存なしで最新版を確認
    Missing --> [*]: 離脱確認後に戻る
    note right of Compare
        更新の自動再送なし。
        どの状態でも認証失効時は旧入力を破棄。
    end note
~~~

通常・拒否 FT1/3/7、未確認・再試行・離脱 FT7/8、比較・再編集 FT2/5/8。比較から直接書き込む経路は禁止（UT6/7）。
申請の業務状態は増やさない。競合は画面の状態であり、Draft や Pending と並ぶ status ではない。

### 設計図の注釈

[申請詳細の設計図](blueprint.html)の番号に対応。**既定のBを採用**（共有・デモ用）。表示条件と入力の保持条件は仕様書に従う。

1. 対象・戻り先・最新状態を示す。未保存なら移動前に確認。AC8
2. 何が失敗し何が残ったかを通知。保存成功後は提出結果だけを案内。AC5,6
3. 権限を再確認した詳細だけを表示。更新時刻は目安。AC3,6
4. 入力はこの画面だけ。自動で保存しない。AC6,8
5. 件名・本文ごとに違いを示す。同じなら一度だけ表示。AC6
6. 編集可の下書きだけ再編集。破棄は確認後、DBの削除ではない。AC6,7
7. 詳細と同時に得た履歴。決裁や削除は再確認後に別操作。AC4,7
8. 取得結果ごとの表示。再試行は読取のみ。AC3,8
9. 破棄の対象と影響を明示。最初の選択とEscはキャンセル。AC6,8

仮の調整値：既存の globals.css の紺・緑・警告色、余白8/16/24px、角丸8/12px、本文16pxを基準。比較は最新版→自分の入力、720px以下で縦並び。
「最新版をもとに編集」を主操作、「自分の入力を破棄」を副操作にする。競合通知にフォーカスを移し、違いは文字でも示す。長い件名は折り返す。
見本のロゴ・サイドバーは外観の参考のみ。既存ナビゲーションの全面改修や公開トップページの変更は含めない。

## 実装の順序と責務

版の比較と権限確認はアプリケーション層、状態遷移はドメイン、DBの更新条件と決裁の一括保存は保存層に置く。
APIの入口だけで比較する案、画面だけで更新を止める案は、別の呼出元から回避できるので採用しない。

| 順 | 対象 | 担当すること |
| --- | --- | --- |
| 1 | docs/API.md、docs/openapi.yaml、src/shared/api-types.ts、packages/shared/src/index.ts | 既存の契約・生成型・WebとAPIの共有型に同じ版の入出力を反映する。生成型は手編集しない |
| 1 | apps/api/src/presentation/http/validation/schemas.ts、mappers/toRequestDto.ts | 入力形式の検証と出力項目の変換を既存の各担当に追加する。型の自動変換は無効のまま |
| 2 | application/requests の Update・Submit・Approve・Reject・Revise・DeleteRequest、共通の読取処理（新規） | 認証済みの本人・チーム・役割、申請ID、期待する版を受け、1回の読取結果に対して権限→版→業務操作の順で判断する |
| 2 | application/auth/permissions.ts、presentation/http/routes/requests.ts | 本人または管理者・決裁資格の既存条件を再利用し、重複する更新前の読取と権限判定を入口から移す。詳細GETの認可は残す。HTTPの入口は入力取出しと応答変換を担当 |
| 2 | application/errors/RequestVersionConflictError.ts（新規）、infrastructure/repositories/PrismaRequestRepository.ts | 更新条件の不一致と照合時の版違いを同じ例外にする。既存の状態違反は別のまま。履歴追加や他のDB障害を版競合にしない |
| 3 | apps/web/src/lib/apiTransport.ts、requestApi.ts | ApiError が status に加えて code も保持する。更新の版を必須にし、従来の本文なし送信を廃止。CSRFの取得と401処理は維持 |
| 3 | lib/requestCreation.ts、components/MiniFlowApp.tsx | 提出にIDだけでなく成功応答の版を渡す。編集後も同様。通信の順序と画面の世代だけを親で扱い、比較ロジックは持たせない |
| 4 | lib/requestEditor.ts、hooks/useRequestEditor.ts、lib/requestConflict.ts（新規） | 編集元の版・フォーム・未保存の参照を分離する。比較の状態遷移を純粋関数にし、既存の離脱確認と連携する |
| 4 | components/RequestDetailView.tsx、RequestConflictPanel.tsx（新規）、lib/messages.ts、画面専用CSS | 比較中は通常操作を差し替え、日英の文言、読み順、フォーカスを整える。比較部品から通信や認可判断は行わない |
| 各段階 | tests/support/requests.ts、tests/application、tests/apps、tests/integration、tests/e2e | 既存の代役と試験を新契約に合わせ、足りない逐次競合の試験を追加。試験仕様とソースの地図も同時に更新 |

Webの注意点：

- 変更前の resolveRequestEditor は保存済み文字列が変わると初期化する。競合後の読取には通常の openDetail を使わず、比較先を別に置く。版が違うのに文字が同じ場合も自動的に版だけを進めない。
- 編集元は申請ID・版・件名・本文を一組として固定する。照合中は入力も更新操作も固定。比較先には詳細と履歴を一組で置く。明示的に編集し直すときだけ基準を切り替える。
- 申請・認証の世代は currentRequestDetail と既存の判定を再利用。別の申請や新しい認証への遅い応答を捨てる。保存の成功と、その後の一覧・詳細取得の失敗は分ける。
- 新しい定数・関数の説明には、版0の意味、照合の順序、画面を離れたときに何を消すかを書く。ロジックとコメントを一緒に更新する。

## 変更の影響と検証

- **互換性**：旧Webや直接利用するクライアントは更新不能になる。版のない書込を許さず、切替前に編集中の作業を終えられるよう案内する。新Webも版のない応答から保存しない。旧APIとの混在は避け、問題時は更新を止めて整合する組で修正する。DBの巻き戻しは不要。
- **既存の制約**：OperationEvents.spec.ts の「版を返さない」期待は変更前のAC6どおり。新仕様では申請の版を返すことと、イベントに本文や認証情報を加えないことを分けて検証する。ConflictResponses.spec.ts で状態違反を確認する際は保存後の正しい版を使う。
- **検証**：[機能FT1〜9](../../tests/functional/request-version-conflict.md)・[単体UT1〜7](../../tests/unit/request-version-conflict.md)。入力検証と権限はAC2/3、保存の一貫性はAC4、画面の復帰はAC5〜8に照合。既存の書式・型・テスト・ビルド・秘密情報検査に加え、隔離DBで同時更新と決裁の一括保存、ブラウザで2タブ・狭い画面・日英を確認する。lintは未整備。実装時は公開APIの独立レビューも対象。
- **基点**：着手時にfetchし、mainとorigin/mainは102ca63で一致。取り込み不要。公開ページのPR #36と分けるため、同じcodex/の命名でcodex/request-version-conflictを作成し、承認済みの設計を引き継いだ。
- **承認範囲**：設計・仕様・試験・設計図をまとめて判断する。受け入れ条件、対象操作、入力保持、権限、移行方法が変わる場合は再確認。依存追加・DB定義変更・公開作業は計画外。実DB試験・外部への反映は別途承認が必要で、前のPRの許可を流用しない。

### 検証の穴

- 現在の必須検査にブラウザ2タブと実DBは含まれない。画面は今回別途確認する。将来は専用環境で `node tests/e2e/containerWorkflow.mjs <試験ツールの場所>` と `pnpm exec vite-node tests/integration/requestConcurrency.integration.ts` を分けて実行する案がある。隔離DB・試験データ・Chrome・Playwrightの準備と実行許可が必要。所要時間は数分以上を見込む。
- 静的なコード検査と依存の既知問題の検査は未設定。将来の候補は `pnpm exec eslint apps packages tests`（依存・設定の追加）と `pnpm audit --prod`（外部通信）。各数十秒〜数分の見込み。今回の変更では依存・CI・基準を変えない。
