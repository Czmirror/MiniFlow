/** 申請APIとの通信を集約する。更新時には、表示内容と一緒に受け取ったIDと版を必ず使う。 */
import type { AuthUserDto, CreateRequestInput, DecisionInput, EditRequestInput, ListRequestsResponse, RequestDetailDto, RequestDto, RequestSummary, RequestListScope, RequestStatus } from "@miniflow/shared";
import { ApiError, csrfHeaders, parseResponse } from "./apiTransport";
import { fetchCurrentUser } from "./authApi";

type RequestActor = Pick<AuthUserDto, "id" | "teamId" | "role">;

/** 別タブのログイン変更を検出する。本人・所属・役割は書き込み本文へ送らない。 */
export async function verifyRequestActor(apiBaseUrl: string, actor: RequestActor) {
  const user = await fetchCurrentUser(apiBaseUrl);
  if (!user || user.id !== actor.id || user.teamId !== actor.teamId || user.role !== actor.role) {
    throw new ApiError("authentication changed; log in again", 401, "CONTEXT_CHANGED");
  }
}

async function requestHeaders(apiBaseUrl: string, actor: RequestActor) {
  // 本人照合の後にCookieが切り替わっても、照合前のログインに結び付いたCSRFヘッダーで拒否される。
  const headers = await csrfHeaders(apiBaseUrl);
  await verifyRequestActor(apiBaseUrl, actor);
  return { "content-type": "application/json", ...headers };
}

/** 新規作成の時点では、まだ版を指定しない。 */
export async function createRequest(apiBaseUrl: string, actor: RequestActor, input: CreateRequestInput): Promise<RequestDto> {
  const response = await fetch(`${apiBaseUrl}/requests`, {
    method: "POST",
    headers: await requestHeaders(apiBaseUrl, actor),
    body: JSON.stringify(input),
    cache: "no-store",
    credentials: "include"
  });

  return checkedRequest(await parseResponse<RequestDto>(response));
}

export async function listRequests(apiBaseUrl: string, includeDeleted = true, options: { scope?: RequestListScope; page?: number; limit?: number; status?: RequestStatus } = {}): Promise<ListRequestsResponse> {
  const params = new URLSearchParams({ includeDeleted: String(includeDeleted) });
  if (options.status) params.set("status", options.status);
  if (options.scope) params.set("scope", options.scope);
  if (options.page !== undefined) params.set("page", String(options.page));
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  const response = await fetch(`${apiBaseUrl}/requests?${params.toString()}`, {
    cache: "no-store",
    credentials: "include"
  });

  return parseResponse<ListRequestsResponse>(response);
}

/** 別タブで切り替わった人の権限を、以前の画面で表示しない。 */
export async function getViewerDetail(apiBaseUrl: string, id: string, actor: RequestActor) {
  const detail = await getRequest(apiBaseUrl, id);
  await verifyRequestActor(apiBaseUrl, actor);
  if (detail.request.teamId !== actor.teamId) {
    throw new ApiError("authentication changed; log in again", 401, "CONTEXT_CHANGED");
  }
  return detail;
}

export async function getRequest(apiBaseUrl: string, id: string): Promise<RequestDetailDto> {
  const response = await fetch(`${apiBaseUrl}/requests/${id}`, {
    cache: "no-store",
    credentials: "include"
  });

  const detail = await parseResponse<RequestDetailDto>(response);
  const request = checkedRequest(detail.request, id);
  // 履歴の欠落を「履歴なし」と扱うと、再確認すべき決裁を隠してしまう。
  const keys = ["canEdit", "canSubmit", "canApprove", "canReject", "canRevise", "canDelete"] as const;
  if (keys.some(key => typeof detail.permissions?.[key] !== "boolean")
    || !Array.isArray(detail.approvals) || detail.approvals.some(entry =>
    !entry || entry.requestId !== id || typeof entry.id !== "string" || typeof entry.actedBy !== "string"
    || typeof entry.createdAt !== "string" || (entry.reason !== null && typeof entry.reason !== "string")
    || (entry.actionType !== "Approved" && entry.actionType !== "Rejected"))
    || typeof request.title !== "string" || typeof request.body !== "string"
    || typeof request.teamId !== "string" || typeof request.createdBy !== "string"
    || typeof request.createdAt !== "string" || typeof request.updatedAt !== "string"
    || !["Draft", "Pending", "Approved", "Rejected", "Deleted"].includes(request.status)) {
    throw new Error("Invalid request detail");
  }
  return detail;
}

type DisplayedRequest = Pick<RequestDto, "id" | "version">;

// 旧APIの応答を初版とみなすと、未確認の内容で更新を続けられてしまう。
function checkedRequest<T extends DisplayedRequest>(request: T, id?: string): T {
  if (!request?.id || (id && request.id !== id) || !Number.isInteger(request.version)
    || request.version < 0 || request.version > 2_147_483_647) {
    throw new Error("Invalid request revision");
  }
  return request;
}

async function mutate(apiBaseUrl: string, actor: RequestActor, request: DisplayedRequest, path: string, input: EditRequestInput | DecisionInput) {
  const { id } = checkedRequest(request);
  const response = await fetch(apiBaseUrl + "/requests/" + id + path, {
    method: path ? "POST" : "PATCH",
    headers: await requestHeaders(apiBaseUrl, actor),
    body: JSON.stringify(input),
    cache: "no-store",
    credentials: "include"
  });
  return checkedRequest(await parseResponse<RequestDto>(response), id);
}

/** 下書きの更新後はサーバーが返した版を使う。 */
export function updateRequest(apiBaseUrl: string, actor: RequestActor, request: DisplayedRequest, input: { title?: string; body?: string }) {
  return mutate(apiBaseUrl, actor, request, "", { title: input.title, body: input.body, expectedVersion: request.version });
}

/** 状態変更は1回だけ実行する。理由は決裁時だけ送る。 */
export function transitionRequest(
  apiBaseUrl: string,
  actor: RequestActor,
  request: DisplayedRequest,
  action: "submit" | "approve" | "reject" | "revise" | "delete",
  reason?: string
) {
  return mutate(apiBaseUrl, actor, request, "/" + action, {
    expectedVersion: request.version,
    reason: action === "approve" || action === "reject" ? reason : undefined
  });
}

/** チーム全体の集計を取得する。本人とチームはサーバーが認証情報から解決する。 */
export async function fetchRequestSummary(apiBaseUrl: string): Promise<RequestSummary> {
  return parseResponse<RequestSummary>(await fetch(`${apiBaseUrl}/requests/summary`, { cache: "no-store", credentials: "include" }));
}
