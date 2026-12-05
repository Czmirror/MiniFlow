# 技術スタック

- pnpm 10.6.3のworkspace。Node.jsはHarnessとViteのため22.12以上を使用する。
- apps/web: Next.js 15（セキュリティ更新後の実行版15.5.29）、React 19、TypeScript。
- apps/api: Fastify 5、Prisma 7、PostgreSQL、TypeScript。
- packages/shared: 共有型。tests/**/*.spec.ts: Vitestによる既存テスト。
- 検証コマンド: pnpm typecheck（workspaceとroot/tests）、pnpm test、pnpm build。
- ルートにVitest 4.1.12、TypeScript 5.9.3系、@types/node 24系を直接宣言し、pnpm-lock.yamlで解決版を固定する。vite-nodeはローカル試験APIの別入口として維持する。
- クリーン環境では pnpm install --frozen-lockfile --ignore-scripts の後に pnpm db:generate でPrisma Clientを明示生成する。
- lintは未整備。型検査は未使用PromiseやDOMの安全性などを網羅しない。
- 検証の定義は .harness/project.json、導入と更新の手順は .harness/README.md。

## 配信

- Web imageは既定で同一Originの`/api`へ接続する。公開API接続先はbuild時に固定され、実行時のenv変更では変わらない。秘密をbuild引数に渡さない。
- Web/APIの公開配信先・TLS終端は未作成。ローカルE2Eだけ既存HTTPS proxyを使う。Nextのbuild IDとDocker image IDで成果物を照合し、HTML/staticの実HTTP headerを記録する。
- 性能の目標は未定。今回、imageサイズの記録は行うが性能改善の主張はしない。

- APIは成功・エラー・空応答を含めて`Cache-Control: no-store`とする。WebのHTML/staticのcache方針は別に維持する。公開先のheader上書きは配信時に確認する。

- Docker用Webは/apiを内部http://api:3001へ転送する。APIの許可Hostはapi:3001。TLS入口はWebだけへ接続し、APIを直接公開しない。公開先のTLS/アクセス制限は未作成。

- Web buildのMINIFLOW_DEPLOY_TARGETはcompose（既定）/railwayだけ。Railwayは内部api.railway.internal:3001へ接続し、API_ALLOWED_HOSTSも同じ値にする。アカウント接続とTrial残枠を確認済み。Web/APIの設定は未適用で、実公開は未完了。

- APIコンテナは既存Prisma CLIとschema/migrationsを同梱する。通常CMDではDB更新せず、個別承認後にCLIを明示実行する。`docs/specs/api-container.md`のAC5と`docs/runbook.md`を参照する。

- 公開前の依存更新は`docs/work/public-security-review/`に記録する。Next/PostCSSとPrisma config/Effectの限定overrideは上流が修正版を要求する版へ追随するとき再評価し、不要なら削除する。
