/** 画面で見た版が更新済みの場合に使う。最新の内容は認可付きの詳細取得でだけ返す。 */
export class RequestVersionConflictError extends Error {
  constructor() {
    super("request has changed");
    this.name = "RequestVersionConflictError";
  }
}
