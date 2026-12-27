/** 競合時の比較材料を編集元から分離する。ブラウザの永続領域には保存しない。 */
import type { RequestDetailDto, RequestDto, AuthUserDto } from "@miniflow/shared";
import { ApiError } from "./apiTransport";
import type { RequestEditForm } from "./requestEditor";

/** 再競合でも最初の案と直近の入力だけを残す。決裁理由は次の操作に自動転記しない。 */
export type Reference = { draft?: RequestEditForm; original?: RequestEditForm; reason?: string };
export type Comparison = {
  issue: "conflict" | "denied" | "unknown" | "savedNotSubmitted" | "savedSubmitUnknown";
  input: Reference | null;
} & ({ phase: "checking" | "failed" | "missing" } | { phase: "ready"; latest: RequestDetailDto });

/** 状態違反など、版違い以外の409で比較画面を出さない。 */
export function isVersionConflict(error: unknown) {
  return error instanceof ApiError && error.status === 409 && error.code === "VERSION_CONFLICT";
}

/** 本文が未変更なら、未保存の差分を作らずに最新版だけを確認する。 */
export function keepInput(request: RequestDto, form: RequestEditForm, reason: string, previous: Reference | null): Reference | null {
  if (request.status === "Pending" && reason) return { reason };
  if (request.status !== "Draft" || (request.title === form.title && request.body === form.body)) return previous;
  return { draft: form, original: previous?.original ?? previous?.draft };
}

/** 表示用の編集条件。APIは毎回認可をやり直す。 */
export function canEditDraft(request: RequestDto, user: AuthUserDto) {
  return request.status === "Draft" && request.teamId === user.teamId &&
    (request.createdBy === user.id || user.role === "Admin");
}
