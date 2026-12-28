/** 取得済みの申請に対する操作案内を作る。保存時はloadForMutationが改めて認可する。 */
import type { RequestPermissions } from "@miniflow/shared";
import type { Request } from "../../domain/request/Request.js";
import type { UserRole } from "../../domain/user/User.js";
import { canApproveRequest, canManageRequest } from "../auth/permissions.js";
import { maxRequestVersion } from "./loadForMutation.js";

/** 申請と同じ時点の状態・版を使い、追加の読取は行わない。 */
export function getRequestPermissions(request: Request, user: { id: string; role: UserRole; teamId: string }): RequestPermissions {
  const actor = { actorId: user.id, actorRole: user.role, createdBy: request.createdBy };
  const writable = request.teamId === user.teamId && request.version < maxRequestVersion;
  const manage = writable && canManageRequest(actor);
  const decide = writable && canApproveRequest(actor);
  return {
    canEdit: manage && request.allows("edit"),
    canSubmit: manage && request.allows("submit"),
    canApprove: decide && request.allows("approve"),
    canReject: decide && request.allows("reject"),
    canRevise: manage && request.allows("revise"),
    canDelete: manage && request.allows("delete")
  };
}
