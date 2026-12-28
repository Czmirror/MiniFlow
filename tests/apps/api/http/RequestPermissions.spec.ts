/** 詳細の案内と直接更新の結果を、業務仕様から独立に列挙した期待値と比べる。保存先だけを置き換える。 */
import { expect, it } from "vitest";
import { Request } from "../../../../apps/api/src/domain/request/Request";
import { httpFixture, requestId, userIds } from "../../../support/http";
import { requestInState } from "../../../support/requests";

const url = "http://localhost:3001/requests/" + requestId;
const roles = ["Applicant", "Approver", "Admin"] as const;
const actions = ["edit", "submit", "approve", "reject", "revise", "delete"] as const;
const allowedByState: Record<string, readonly string[]> = {
  Draft: ["edit", "submit", "delete"], Pending: ["approve", "reject"],
  Rejected: ["revise", "delete"], Approved: [], Deleted: []
};

it.each(roles)("%sの本人・他人と5状態で詳細と更新を照合する", async role => {
  const { server, requests, login } = await httpFixture();
  try {
    const headers = await login(role);
    for (const own of [true, false]) {
      const createdBy = own ? userIds[role] : role === "Applicant" ? userIds.Approver : userIds.Applicant;
      for (const status of ["Draft", "Pending", "Rejected", "Approved", "Deleted"] as const) {
        const seed = requestInState(status);
        const request = Request.rehydrate({ ...seed, id: requestId, createdBy,
          approvals: seed.approvals.map(entry => ({ ...entry, requestId })) });
        requests.records.set(requestId, request);
        const detail = await server.inject({ url, headers });
        expect(detail.statusCode).toBe(200);
        const flags = detail.json().permissions;
        expect(Object.keys(flags)).toHaveLength(6);
        for (const action of actions) {
          requests.records.set(requestId, request);
          const before = JSON.stringify(request);
          const writes = requests.writes.length;
          const decision = action === "approve" || action === "reject";
          const qualified = decision ? role !== "Applicant" && !own : own || role === "Admin";
          const permitted = qualified && allowedByState[status].includes(action);
          const label = [role, own, status, action].join("/");
          const key = "can" + action[0].toUpperCase() + action.slice(1);
          expect(flags[key], label).toBe(permitted);
          const response = await server.inject(action === "edit"
            ? { url, method: "PATCH", headers, payload: { expectedVersion: 0, title: "変更" } }
            : { url: url + "/" + action, method: "POST", headers, payload: { expectedVersion: 0 } });
          expect(response.statusCode, label).toBe(!qualified ? 403 : permitted ? 200 : 409);
          expect(requests.writes.length, label).toBe(writes + Number(permitted));
          if (!permitted) expect(JSON.stringify(requests.records.get(requestId)), label).toBe(before);
        }
      }
    }
  } finally {
    await server.close();
  }
});

it("権限と所属を変更した後は古いセッションでも以前の資格を使えない", async () => {
  const { server, requests, users, login } = await httpFixture();
  try {
    const headers = await login("Approver");
    const id = userIds.Approver;
    const draft = Request.createDraft({ id: requestId, teamId: "team-1", createdBy: userIds.Applicant, title: "test", body: "test" });
    requests.records.set(requestId, draft.submit());
    const approve = () => server.inject({ url: url + "/approve", method: "POST", headers, payload: { expectedVersion: 0 } });
    expect((await server.inject({ url, headers })).json().permissions.canApprove).toBe(true);
    await users.updateProfile({ id, role: "Applicant" });
    expect((await approve()).statusCode).toBe(403);
    await users.updateProfile({ id, teamId: "team-2", role: "Admin" });
    expect((await approve()).statusCode).toBe(404);
    expect(requests.writes).toHaveLength(0);
    const list = "http://localhost:3001/requests";
    expect((await server.inject({ url: list, headers })).json().total).toBe(0);
    expect((await server.inject({ url: list + "/summary", headers })).json().total).toBe(0);
    requests.records.set(requestId, Request.rehydrate({ ...draft, teamId: "team-2", version: 2147483647 }));
    const detail = (await server.inject({ url, headers })).json();
    expect(Object.values(detail.permissions)).toEqual(Array(6).fill(false));
  } finally {
    await server.close();
  }
});
