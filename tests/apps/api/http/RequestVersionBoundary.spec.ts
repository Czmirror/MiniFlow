/** 実際のHTTP入口から、古い画面の逐次更新・再提出・入力境界を試す。保存先だけを置換する。 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Request } from "../../../../apps/api/src/domain/request/Request";
import { httpFixture, requestId, userIds } from "../../../support/http";

let fixture: Awaited<ReturnType<typeof httpFixture>>;
let headers: Awaited<ReturnType<typeof fixture.login>>;
const base = "http://localhost:3001/requests";
const url = base + "/" + requestId;
const draft = Request.createDraft({ id: requestId, teamId: "team-1", createdBy: userIds.Applicant, title: "title", body: "body" });
beforeEach(async () => {
  fixture = await httpFixture();
  fixture.requests.records.set(requestId, draft);
  headers = await fixture.login();
});
afterEach(async () => { await fixture.server.close(); });

it("先に完了した保存を守り、1回の操作内で申請を読み直さない", async () => {
  const { server, requests } = fixture;
  const detail = () => server.inject({ url, headers });
  const first = (await detail()).json().request;
  const second = (await detail()).json().request;
  expect(first.version).toBe(0);
  const find = vi.spyOn(requests, "findById");
  const save = (expectedVersion: number, body: string) => server.inject({
    url, method: "PATCH", headers, payload: { expectedVersion, body, version: 77, teamId: "other", actorRole: "Admin" }
  });
  const saved = await save(first.version, "3台");
  expect(saved.json()).toMatchObject({ version: 1, body: "3台", teamId: "team-1" });
  expect(find).toHaveBeenCalledTimes(1);
  const stale = await save(second.version, "2台");
  expect(stale.statusCode).toBe(409);
  expect(stale.json()).toEqual({ error: { code: "VERSION_CONFLICT", message: "request has changed", status: 409 } });
  expect((await detail()).json()).toEqual({ request: saved.json(), approvals: [], permissions: { canEdit: true, canSubmit: true, canDelete: true, canRevise: false, canApprove: false, canReject: false } });
  expect((await server.inject({ url: base, headers })).json().items[0]).toEqual(saved.json());
  expect(requests.writes).toHaveLength(1);
});

it.each(["edit", "submit", "approve", "reject", "revise", "delete"])("%sの版は必須で型変換しない", async action => {
  const edit = action === "edit";
  const send = (expectedVersion?: unknown) => fixture.server.inject({
    url: edit ? url : url + "/" + action, method: edit ? "PATCH" : "POST", headers,
    payload: { expectedVersion, ...(edit ? { title: "title" } : {}) }
  });
  for (const value of [undefined, null, "", "0", false, -1, 1.5, [], {}, 2147483648]) {
    expect((await send(value)).statusCode).toBe(400);
  }
  if (action === "approve" || action === "reject") headers = await fixture.login("Approver");
  expect((await send(2147483647)).json().error.code).toBe("VERSION_CONFLICT");
  const pending = draft.submit();
  const invalid = edit || action === "submit" || action === "delete" ? pending : draft;
  fixture.requests.records.set(requestId, invalid);
  expect((await send(0)).json().error.code).toBe("STATE_CONFLICT");
  expect(fixture.requests.writes).toHaveLength(0);
  const rejected = pending.reject({ actorId: userIds.Approver, approvalId: "fixture" }).request;
  const valid = action === "revise" ? rejected : action === "approve" || action === "reject" ? pending : draft;
  fixture.requests.records.set(requestId, valid);
  expect((await send(0)).json().version).toBe(1);
  // 同じ件名や同じ状態に見えても、成功前に開いた画面の版は有効に戻らない。
  const repeated = await send(0);
  expect(repeated.statusCode).toBe(409);
  expect(repeated.json().error.code).toBe("VERSION_CONFLICT");
  expect(fixture.requests.writes).toHaveLength(1);
  expect(await fixture.requests.findById(requestId)).toBe(fixture.requests.writes[0]);
});

it("本文なしの旧画面、版だけの編集、nullの理由では保存しない", async () => {
  for (const action of ["submit", "approve", "reject", "revise", "delete"]) {
    expect((await fixture.server.inject({ method: "POST", url: url + "/" + action, headers })).statusCode).toBe(400);
  }
  const payload = { expectedVersion: 0 };
  expect((await fixture.server.inject({ url, method: "PATCH", headers, payload })).statusCode).toBe(400);
  const invalidDecision = { ...payload, reason: null };
  expect((await fixture.server.inject({ url: url + "/reject", method: "POST", headers, payload: invalidDecision })).statusCode).toBe(400);
  expect(fixture.requests.writes).toHaveLength(0);
});

it("同じPendingでも、以前の提出を見た承認者の決裁は履歴に残さない", async () => {
  const approver = await fixture.login("Approver");
  const post = (action: string, expectedVersion: number, actor = headers) =>
    fixture.server.inject({ method: "POST", url: url + "/" + action, headers: actor, payload: { expectedVersion } });
  expect((await post("submit", 0)).json().version).toBe(1);
  expect((await post("reject", 1, approver)).json().version).toBe(2);
  expect((await post("revise", 2)).json().version).toBe(3);
  expect((await post("submit", 3)).json().version).toBe(4);
  expect((await post("approve", 1, approver)).json().error.code).toBe("VERSION_CONFLICT");
  const unchanged = await fixture.requests.findById(requestId);
  expect(unchanged?.version).toBe(4);
  expect(unchanged?.approvals.map(a => a.actionType)).toEqual(["Rejected"]);
  expect((await post("approve", 4, approver)).json().version).toBe(5);
});

it("未認証・CSRF欠落・不在・版上限を競合と混同しない", async () => {
  const submit = { method: "POST" as const, url: url + "/submit", payload: { expectedVersion: 2147483647 } };
  expect((await fixture.server.inject(submit)).statusCode).toBe(401);
  expect((await fixture.server.inject({ ...submit, headers: { cookie: headers.cookie } })).statusCode).toBe(403);
  fixture.requests.records.clear();
  expect((await fixture.server.inject({ ...submit, headers })).statusCode).toBe(404);
  fixture.requests.records.set(requestId, Request.rehydrate({ ...draft, version: 2147483647 }));
  expect((await fixture.server.inject({ ...submit, headers })).statusCode).toBe(500);
  expect(fixture.requests.writes).toHaveLength(0);
});
