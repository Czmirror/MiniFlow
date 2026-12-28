/** 画面の版の引継ぎ、未保存入力の保持、競合と他の失敗の区別を通信境界と実際の部品で確認する。 */
import { createRequire } from "node:module";
import type { components } from "../../../src/shared/api-types";
import { afterEach, expect, expectTypeOf, it, vi } from "vitest";
import type { RequestDto } from "../../../packages/shared/src";
import { isVersionConflict, keepInput } from "../../../apps/web/src/lib/requestConflict";
import { getRequest, getViewerDetail, transitionRequest, updateRequest } from "../../../apps/web/src/lib/requestApi";
import { ApiError } from "../../../apps/web/src/lib/apiTransport";
import { hasUnsavedRequest, resolveRequestEditor } from "../../../apps/web/src/lib/requestEditor";
import { messages } from "../../../apps/web/src/lib/messages";

const permissions = { canEdit: false, canSubmit: false, canApprove: false, canReject: false, canRevise: false, canDelete: false };
const owner = { id: "owner", teamId: "team-1", role: "Applicant" as const };
const base = "http://fixture.invalid";
const draft: RequestDto = {
  id: "fixture", version: 0, title: "備品購入", body: "1台", teamId: "team-1", createdBy: "owner",
  status: "Draft", createdAt: "", updatedAt: "", deletedAt: null
};
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
afterEach(() => vi.unstubAllGlobals());

it("編集の版0と、編集成功後に返った版を別々に送る", async () => {
  const requests: unknown[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/auth/csrf")) return response({ csrfToken: "fixture" });
    if (url.endsWith("/auth/me")) return response(owner);
    requests.push(JSON.parse(String(init.body)));
    return response({ ...draft, version: 8 });
  });
  const saved = await updateRequest(base, owner, draft, { title: "変更" });
  await transitionRequest(base, owner, saved, "submit");
  for (const action of ["approve", "reject", "revise", "delete"] as const) {
    await transitionRequest(base, owner, draft, action, "理由");
  }
  expect(requests).toEqual([
    { title: "変更", expectedVersion: 0 }, { expectedVersion: 8 },
    { expectedVersion: 0, reason: "理由" }, { expectedVersion: 0, reason: "理由" },
    { expectedVersion: 0 }, { expectedVersion: 0 }
  ]);
});

it("公開する編集型も版と少なくとも1項目を要求する", () => {
  type Edit = components["schemas"]["UpdateRequestBody"];
  expectTypeOf<{ title: string }>().not.toExtend<Edit>();
  expectTypeOf<{ expectedVersion: number }>().not.toExtend<Edit>();
  expectTypeOf<{ expectedVersion: number; title: string }>().toExtend<Edit>();
  expectTypeOf<{ expectedVersion: number; body: string }>().toExtend<Edit>();
});

it.each([{ id: "other" }, { teamId: "other" }, { role: "Admin" }])("別タブで認証情報が変わったら旧入力を送らない %o", async changed => {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push(url);
    return response(url.endsWith("/auth/me") ? { ...owner, ...changed } : { csrfToken: "fixture" });
  });
  await expect(updateRequest(base, owner, draft, { body: "送信禁止" })).rejects.toMatchObject({ code: "CONTEXT_CHANGED" });
  expect(calls).toEqual([base + "/auth/csrf", base + "/auth/me"]);
});

it.each([{ id: "admin", role: "Admin" }, { teamId: "other" }, { role: "Admin" }])("別の認証で取得した権限を表示しない %o", async change => {
  vi.stubGlobal("fetch", async (url: string) => response(url.endsWith("/auth/me")
    ? { ...owner, ...change }
    : { request: draft, approvals: [], permissions: { ...permissions, canDelete: true } }));
  await expect(getViewerDetail(base, draft.id, owner)).rejects.toMatchObject({ code: "CONTEXT_CHANGED" });
});

it.each([undefined, [null], [{ requestId: "other" }]])("欠落・不正な履歴は比較に使わない %o", async approvals => {
  vi.stubGlobal("fetch", async () => response({ request: draft, approvals, permissions }));
  await expect(getRequest(base, draft.id)).rejects.toThrow("Invalid request detail");
});

it.each([undefined, {}, { ...permissions, canDelete: "false" }])("権限情報の欠落・型違いを拒否する %o", async value => {
  vi.stubGlobal("fetch", async () => response({ request: draft, approvals: [], permissions: value }));
  await expect(getRequest(base, draft.id)).rejects.toThrow("Invalid request detail");
});

it("版を返さない詳細からは操作を開始できない", async () => {
  vi.stubGlobal("fetch", async () => response({ request: { id: draft.id } }));
  await expect(getRequest(base, draft.id)).rejects.toThrow("Invalid request revision");
});

it("エラー文言ではなくHTTPの状態とエラーコードで版競合を区別する", async () => {
  vi.stubGlobal("fetch", async () => response({ error: { code: "VERSION_CONFLICT", message: "changed" } }, 409));
  const error = await getRequest(base, draft.id).catch(e => e);
  expect(isVersionConflict(error)).toBe(true);
  expect(isVersionConflict(new ApiError("changed", 409, "STATE_CONFLICT"))).toBe(false);
  expect(isVersionConflict(new ApiError("changed", 403, "VERSION_CONFLICT"))).toBe(false);
  expect(isVersionConflict(new TypeError("changed"))).toBe(false);
});

it("再編集後も参照だけで離脱確認し、再競合は最初の案と直前の入力だけ残す", () => {
  const first = keepInput(draft, { title: " A ", body: "2台\n" }, "", null);
  const latest = { ...draft, version: 1 };
  const previous = resolveRequestEditor(null, "owner", draft);
  const editor = resolveRequestEditor(previous, "owner", latest, true);
  expect(editor?.version).toBe(1);
  expect(hasUnsavedRequest(editor)).toBe(true);
  const second = keepInput(latest, { title: "B", body: "3台" }, "", first);
  const third = keepInput(latest, { title: "C", body: "4台" }, "", second);
  expect(third).toEqual({ draft: { title: "C", body: "4台" }, original: first?.draft });
  expect(keepInput(draft, draft, "", null)).toBeNull();
  expect(keepInput({ ...draft, status: "Pending" }, draft, "決裁用", null)).toEqual({ reason: "決裁用" });
});

it.each(["ja", "en"] as const)("比較中は編集・削除・決裁を送れず、最新が提出済みなら再編集も出さない (%s)", async locale => {
  const web = createRequire(process.cwd() + "/apps/web/package.json");
  const { createElement } = web("react");
  const { renderToStaticMarkup } = web("react-dom/server");
  const path = "../../../apps/web/src/components/RequestConflictPanel";
  const { RequestConflictPanel } = await import(path);
  const labels = messages[locale];
  const render = (phase: string, status = "Draft") => renderToStaticMarkup(createElement(RequestConflictPanel, {
    labels, currentUser: { id: "owner", teamId: "team-1" },
    comparison: { phase, issue: "conflict", input: { draft: { title: draft.title, body: "<img>\n2台" } },
      latest: { permissions: { ...permissions, canEdit: status === "Draft" }, request: { ...draft, status, body: "3台" }, approvals: [] } }
  }));
  const html = render("ready");
  expect(html).toContain(labels.editLatest);
  expect(html).toContain("&lt;img&gt;\n2台");
  expect(html).toContain(labels.sameContent);
  expect(html).not.toContain(labels.deleteRequest);
  expect(html).not.toContain(labels.submitRequest);
  expect(render("ready", "Pending")).not.toContain(labels.editLatest);
  expect(render("checking")).toContain(labels.checkLatest);
  expect(render("failed")).toContain(labels.retryLatest);
  expect(render("failed")).toContain("&lt;img&gt;");
  expect(render("missing")).toContain(labels.missingRequest);
});
