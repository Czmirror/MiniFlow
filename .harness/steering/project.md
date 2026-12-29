# MiniFlowの作業コンテキスト

2026-10-25に `.ai-context/hot.md` から移行。以下は要件・既知の課題であり、現在の実装状況を保証しない。

## Current Permission Issues

- Team switcher is visible to all users in the top-right area.
- Requesters and approvers can freely change their current team.
- This is incorrect because team assignment should be controlled only by system administrators.
- Normal users must not freely join or switch teams.
- For normal users, current team should be displayed as read-only.

## Current Layout Issues

- The left header title always displays "ダッシュボード" regardless of the current page.
- Page title must reflect the current route.

Expected titles:

- ダッシュボード
- 申請一覧
- 自分の申請
- 承認待ち
- 申請作成
- 申請詳細
- アカウント設定
- ユーザー管理

## Next Fix Priority

1. Restrict team switching to system administrators only
2. Replace team selector with read-only team display for normal users
3. Fix page title handling based on current route
4. Add permission checks for team-related operations
5. Add layout tests for page title rendering

## Decision

- Team assignment is admin-controlled.
- Normal users cannot freely switch organizations or teams.
- Current page title must always match the active route.

---

## 未確定事項

未確定の設計判断は実装前に確認する。

## Questions
RoleとApproverPolicyの責務境界。

## Next implementation
1. Role enum追加
2. Permission判定
3. Submit usecase追加
4. Status UI改善





---
## UI Scope (MVP)
Required screens:
- Login
- Dashboard
- Request List
- My Requests
- Pending Approvals
- Request Create
- Request Detail
- Account Settings
- User Management
User Management actions:
- Create User
- Edit User
- Disable User
Do NOT implement:
- Public signup
- Email invitation
- Notification center
- LINE integration
- Multi-step approval
---
## Active Areas
- apps/api/src/domain/request
- apps/api/src/domain/user
- Prisma schema/migrations
- request approval lifecycle
- account settings
- domain/application tests
---
## Ignore For Now
- LINE integration
- notification system
- deployment optimization
- full i18n framework

## ソースの地図

- `docs/work/role-separation/`: 運営管理者・顧客管理者・業務権限を分ける設計提案と試験案。現行仕様への実装・DB適用は未実施。

- `apps/web/app/page.tsx` は公開紹介の入口、`apps/web/app/app/page.tsx` は従来の業務アプリの入口。公開紹介の構成と見た目は `PublicHomepage.tsx` と専用CSSに置く。
- `apps/web/src/assets/request-detail.png` は架空データで撮影した掲載用画像。紹介ページから静的に読み込み、通常ビルドとWebコンテナの両方で配信する。出典は `docs/work/public-homepage/plan.md` に記録する。

- `tests/support/postgresBrowserServer.ts` は使い捨てPostgreSQLへ本番HTTP・保存処理を接続する試験入口。DB定義は `tests/integration/browser.compose.yml`、手順と結果は `docs/work/postgres-workflow-e2e/result.md`。

- `tests/support/browserServer.ts` は架空ユーザーとメモリ保存先を使うローカル専用APIの入口。手順と結果は `docs/work/local-workflow-e2e/result.md`。

- `.github/workflows/validation.yml`: 同一repositoryのPR・main push・手動実行を、既存Profileへ接続する。private Harnessの参照権限を専用secretに限定し、forkは対象外とする。
- `.github/scripts/harness-ref.mjs`: 固定pathのgitlinkを検証し、CIの取得先revisionだけを出力する。秘密の入力とネットワーク操作は持たない。

- `apps/api/src/presentation/http/`: HTTP・認証cookie・レスポンス変換。
- `apps/api/src/application/`: 認証・申請usecaseと保存契約。
- `apps/api/src/domain/`: 現行のRequest/Approval/User。申請テストの正本。
- `apps/api/src/infrastructure/`: Prisma・DB・password/JWT等の外部I/O。
- `apps/web/app/` と `apps/web/src/`: Next.jsの入口、画面、APIクライアント。
- `apps/web/src/components/RequestDeleteAction.tsx`: 申請名・注意書き・キャンセルを持つ削除確認。通信は親画面が担当する。
- `apps/web/src/lib/requestEditor.ts`: 未保存の下書きと保留中の移動の純粋な状態遷移。認証境界・申請・保存基準が変わると旧状態を使わない。
- `apps/web/src/hooks/useRequestEditor.ts`: 編集状態とブラウザ離脱警告の寿命。実際の移動・通信は親へ委ねる。
- `apps/web/src/components/RequestLeaveDialog.tsx`: 未保存の下書きから移動する前の確認とfocus復帰。
- 申請の操作可否は application/requests/GetRequestPermissions.ts、閲覧時の案内は RequestActionGuidance.tsx、詳細の見た目は request-detail.css。仕様は docs/specs/request-permissions.md。
- `packages/shared/src/`: 通信用の共有型。`src/shared/api-types.ts` はOpenAPI生成型として保持。
- `tests/domain/` と `tests/application/`: 現行APIの状態遷移・usecaseを検証。旧rootのdomain/applicationは削除済み。
- `tests/support/requests.ts`: 固定時刻のfixtureとメモリ保存先。業務ルールは本番からimportする。
- `tests/apps/`: 現行APIの認証・承認保存契約、HTTP/画面の既存検査。
- `docs/templates/request-state-transition.md`: 旧テストから現行テストへの対応案内。

### 申請詳細の読みやすさ

- `components/RequestDetailView.tsx`: 状態・理由・本文・操作・履歴の読み順を組み立てる。取得・編集状態は親が持つ。
- `components/RequestDetailActions.tsx`: 既存の状態・本人・役割に応じた操作を表示し、実行を親へ返す。
- `components/RequestApprovalHistory.tsx`: 実際の決定履歴を表示する。順序は表示モデルから受け取る。
- `lib/requestDetailPresentation.ts`: 非破壊の時刻順と現在に対応する理由を求める。日時欠けを最新とは扱わない。
- `components/StatusBadge.tsx`と`lib/displayFormat.ts`: 一覧・詳細で共有する状態と日時・識別子の表示。
- 仕様・試験・作業記録は`docs/specs/request-detail-readability.md`、`docs/tests/`、`docs/work/harness-refresh-detail-design/`。

## 既知の問題

全体レビューと段階的な改善計画は `docs/work/harness-source-review/`。第1段階は検証依存・テスト移行・書式修正のみ。公開registerと要件の衝突、入力・認証・競合・UIの課題は後続段階で扱い、この段階で仕様を変更しない。過去の課題一覧には対処済み項目も含まれ、実装状況はレビュー記録と照合する。

## 第2段階の変更

- `presentation/http/createHttpServer.ts`: Host/Origin・入力schema・認証pluginとrouteを組み立てる。保存先を注入し、実DBの組立はserver.tsに残す。
- `presentation/http/validation/schemas.ts` と `application/auth/validation/profile.ts`: HTTP構造とauth profileの条件。
- `cli/adminCommand.ts` / `cli/createAdmin.ts`: 管理者CLIの入力処理とローカル実行。公開signupは削除。旧Web AuthPanelも削除。
- `tests/support/http.ts`: 実HTTPへ接続するメモリ保存先と架空ユーザー。
- JWTは8時間、password変更は認証世代を増やして全失効。設定・適用・初期Admin作成は `docs/runbook.md`。
- sessionVersion migrationはファイル作成のみ。実DBへの適用・実ユーザー作成は未実施。
- 第2段階の仕様・試験・記録は `docs/API.md`、`docs/tests/`、`docs/work/auth-input-boundaries/`。
- `apps/web/src/lib/apiTransport.ts`: WebのHTTP失敗statusとCSRFキャッシュを保持する。401を受けた画面は認証stateを破棄してログインへ戻る。

## 第3段階の変更

- Requestの保存versionはrepositoryが成功時だけincrementし、全申請更新で比較する。申請DTOはversionを返す。認証のsessionVersionは非公開。
- `infrastructure/auth/csrf.ts`はログインsessionに結び付けたHMACを扱い、Web apiTransportは未完了の同時取得だけ共有する。
- `presentation/http/operationEvents.ts`は応答完了後の業務イベントを固定fieldで記録する。
- `tests/integration/requestConcurrency.integration.ts`は専用DBへの明示起動用。既存.envを使わず、承認された使い捨てDBに限定する。
- 第3段階の仕様はdocs/API.md、試験はdocs/tests、計画と記録はdocs/work/concurrency-csrf。

## 申請のページ送りと集計

- `application/requests/GetRequestSummary.ts`: 同一チームの全件集計をrepositoryへ依頼する。
- `apps/web/src/hooks/useRequestCollection.ts`: 認証・画面・ページに対応する取得状態と旧応答の無効化。
- `apps/web/src/lib/requestCollection.ts`: 全件集計と用途別ページの取得、空の最終ページの補正。
- `apps/web/src/lib/requestListSelection.ts`: 一覧別のページ・状態条件を扱う純粋な状態操作。認証・所属・権限の境界が変わると初期位置に戻す。
- 一覧の用途はall/mine/pendingApprovals。本人とチームはサーバーの認証情報から解決する。Webの全件集計はサーバー応答を使用する。

- `tests/integration/requestPagination.integration.ts`: 専用の使い捨てPostgreSQLだけでページ境界と同時刻の安定順を検証する明示起動用試験。

## 本人情報の画面同期

- `apps/web/src/lib/currentRequestDetail.ts`: 呼び出し元の世代と照合し、古い詳細の成功・失敗を破棄する。通信と画面状態は所有しない。
- `apps/web/src/lib/managedUserChange.ts`: 管理更新応答が本人の所属・権限境界を変えるかを判定する。
- `MiniFlowApp.handleUserUpdate`: 本人変更を反映し、所属・role変更では旧画面と未保存入力をresetする。認証破棄後の遅い応答は世代で拒否する。
- 画面仕様は`docs/specs/account-context.md`、試験は`docs/tests/`、作業記録は`docs/work/account-context-sync/`。

## 表示言語の分離

- `apps/web/src/lib/messages.ts`: 日本語・英語の文言と読み取り専用型を持つ。選択中の言語は持たない。
- `MiniFlowApp`は自身のlocaleから文言を選び、子画面と表示補助へ明示的に渡す。
- `tests/apps/web/LocaleIsolation.spec.ts`: 本番のDashboardと表・状態表示を交互に日英で描画する回帰試験。
- 計画・検証記録は`docs/work/locale-isolation/`。

## API内部の依存境界

- `domain/errors/StateConflictError.ts`: 業務状態違反の例外。HTTP 409への変換はHTTP routeが担当する。
- `application/ports/PasswordOperations.ts`: 認証usecaseが受け取る非同期hash・照合の契約。
- `infrastructure/auth/password.ts`: 既存のbcrypt実装。HTTPとCLIの組立がusecaseへ明示的に渡す。
- 試験と記録は`docs/tests/unit/api-dependency-boundaries.md`と`docs/work/api-dependency-boundaries/`。

## ダッシュボードの一覧導線

- `apps/web/src/lib/dashboardShortcut.ts`: 件数カードと抜粋の操作を、固定の一覧と状態へ対応させる。通信・集計・認可は持たない。
- 仕様・試験と計画は`docs/specs/dashboard-shortcuts.md`、`docs/tests/`、`docs/work/dashboard-shortcuts/`。

## 一覧の状態フィルター

- `lib/requestStatusFilter.ts`: 固定選択肢と未知値の拒否。表示名は既存messagesを使う。
- `useRequestCollection`: 一覧別の条件を認証・所属境界内で保持し、条件変更でpageと取得世代を更新する。
- `MiniFlowApp.RequestList`: 条件・取得結果・再試行を表示し、通信は取得hookへ委ねる。
- 仕様は`docs/specs/request-status-filter.md`、試験と記録は`docs/tests/`と`docs/work/request-status-filter/`。

## 申請作成後の復帰

- `apps/web/src/lib/requestCreation.ts`: 作成の確認と提出結果を区別する。作成を同期通知してから任意の提出を1回だけ実行し、古い成功・失敗は破棄する。画面状態は持たない。
- `MiniFlowApp.createFromForm`: 作成確認直後に入力を初期化して対象IDを詳細へ保持する。部分失敗は既存の詳細再試行と同じ申請の提出から復帰する。
- 仕様は`docs/specs/request-create-recovery.md`、試験と記録は`docs/tests/`と`docs/work/request-create-recovery/`。作成応答自体の消失に対する永続的な重複防止は対象外。

## 公開プレビューの起動設定

- `infrastructure/config/env.ts`は本番のHTTPS Origin・明示Host/DB・署名鍵を検証し、CookieのSecure属性を返す。`createHttpServer`が認証routeへ渡す。
- 仕様と試験は`docs/specs/preview-config.md`・`docs/tests/`、公開前の手順は`docs/runbook.md`、検証と残課題は`docs/work/preview-config/`。公開先へのデプロイは未実施。

## APIの本番コンテナ

- `apps/api/Dockerfile`はNode 22でAPIをbuildし、非rootで成果物を起動する。`.dockerignore`はAPIに必要な入力だけを許可する。
- `docs/specs/api-container.md`・`docs/tests/functional/api-container.md`・`docs/work/preview-api-container/`に契約と検証を置く。Web・TLS・DBの配信は対象外。

## 本番コンテナのE2E

- `tests/integration/container.compose.yml`は固定loopbackの使い捨てDBと本番API image、`tests/support/containerSeed.ts`は空の固定DBだけの初期化を担当する。
- `tests/support/containerProxy.mjs`はローカルHTTPSの試験入口、`tests/e2e/containerWorkflow.mjs`はブラウザ操作を担当する。Playwrightは一時tools directoryから読み、projectの依存へ追加しない。
- 試験仕様・手順・結果は`docs/tests/functional/container-workflow-e2e.md`と`docs/work/container-workflow-e2e/`。標準CIとは分けて実施する。

## 管理者操作のE2E

- `tests/e2e/adminManagement.mjs`は架空ユーザーの作成・所属/ロール変更・無効化と一般ユーザーの拒否を画面で確認する。`containerWorkflow.mjs`の共通login/復帰/結果記録を再利用する。
- 検証結果と残課題は`docs/work/admin-management-e2e/`。アプリの認可契約や公開環境は変更しない。

## 本人設定のE2E

- `tests/e2e/accountSecurity.mjs`は表示名・日英切替・パスワード変更と2セッションの失効を画面から検証する。ブラウザ寿命と認証helperは既存の入口を再利用する。
- 計画・結果は`docs/work/account-security-e2e/`。製品の認証仕様・依存・CIは変更しない。

## 承認済みの操作案内

- 承認済みの操作案内は`RequestDetailActions`と共通辞書が担当する。日英の回帰試験と本番E2Eの記録は`docs/work/request-action-guidance/`。

## Webの本番コンテナ

- `apps/web/Dockerfile`と専用ignoreは必要な入力だけでstandalone Webを作り、非rootで起動する。Next設定の`MINIFLOW_STANDALONE=1`はDocker buildだけで指定する。
- `tests/integration/container.compose.yml`はWebも起動する。既存HTTPS proxyと22項目のdriverを再利用する。仕様は`docs/specs/web-container.md`、記録は`docs/work/preview-web-container/`。

## API応答の保存禁止

- `createHttpServer`の送信hookはAPI全体へ`Cache-Control: no-store`を適用する。仕様と実応答の記録は`docs/specs/api-cache-safety.md`・`docs/work/api-cache-safety/`。`ApiCacheControl.spec.ts`と既存E2Eで成功/拒否/障害を確認する。

## Web経由のAPI接続

- Docker用next.configの固定rewritesは/apiを内部api:3001へ転送する。試験proxyはTLSだけを担当し、ComposeのAPI portは非公開。契約と検証は`docs/specs/same-origin-preview.md`と`docs/work/same-origin-preview/`。

## Railway無料枠の準備

- `src/config/apiProxy.ts`はcompose/railwayを固定内部URLへ対応させる。`tests/integration/railway.compose.yml`は同じ専用DBでRailway内部DNSを再現するoverride。手順と未完了条件は`docs/work/railway-free-preview/`。

## 公開前の依存監査

- 2026-11-29のmain d46b5a5で本番依存監査にcritical6/high42/moderate27/low4の検出。攻撃成立の確認とは区別する。結果と更新候補は`docs/work/public-security-review/`。同じメジャー内の修正後はHigh1件（deepmerge-ts7）が残る。成立条件の調査は同directoryのremaining.md。修正・再評価前に公開設定を適用しない。

## Prisma7の公開前更新

- Clientの生成先はapps/api/src/generated/prismaで、Git管理せず明示生成する。infrastructure/db/createPrismaClient.tsはAPI・管理CLI・隔離DB試験が共有するアダプターの組立を担う。prisma.config.tsはCLIの接続設定を持つ。
- 計画・検証・公開の支障一覧はdocs/work/prisma7-security/。本番依存の監査と全依存の監査、DB互換性の未検証を区別する。

## 画面の版と保存競合（P0-1）

- `apps/api/src/application/requests/loadForMutation.ts`: 更新対象を1回取得し、所属・操作権限を確認してから画面の版と比較する。
- `apps/api/src/application/errors/RequestVersionConflictError.ts`: 画面の版違いと保存時の条件不一致を区別なく伝える。HTTPは409 VERSION_CONFLICT。
- `apps/web/src/lib/requestApi.ts`: 更新直前の本人照合と表示済みの版の送信。作成は版不要。
- `apps/web/src/lib/requestConflict.ts`: 編集元と、比較する最新の詳細・手元の入力を分離する。
- `apps/web/src/components/RequestConflictPanel.tsx` と `apps/web/app/request-conflict.css`: 比較・破棄確認・再編集時の参照表示。再取得や保存は親に委ねる。
- `tests/e2e/requestConflict.mjs`: 業務E2Eの2タブ保存と再編集。仕様は `docs/specs/request-version-conflict.md`。
