/** 更新用の申請を一度だけ取得する。照合後の再読取で、利用者が見ていない版を操作しないため。 */
import type { RequestRepository } from "../ports/RequestRepository.js";
import type { UserRole } from "../../domain/user/User.js";
import { canApproveRequest, canManageRequest } from "../auth/permissions.js";
import { AuthorizationError } from "../errors/AuthorizationError.js";
import { InputValidationError } from "../errors/InputValidationError.js";
import { RequestVersionConflictError } from "../errors/RequestVersionConflictError.js";
import { getRequestById } from "./GetRequestById.js";

/** 本人・所属・役割は認証結果から、期待する版だけを画面から受け取る。 */
export type MutationInput = {
  id: string;
  teamId: string;
  actorId: string;
  actorRole: UserRole;
  expectedVersion: number;
};

// PostgreSQLの既存の整数列の上限。最大値に達した行は版を巻き戻さない。
export const maxRequestVersion = 2_147_483_647;

/** 不在はnull。権限のない相手には、版の一致・不一致を知らせない。 */
export async function loadForMutation(repository: RequestRepository, input: MutationInput, mode: "manage" | "decide") {
  const { expectedVersion, actorRole, teamId } = input;
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0 || expectedVersion > maxRequestVersion) {
    throw new InputValidationError("invalid expectedVersion");
  }
  if (typeof input.actorId !== "string" || !input.actorId.trim() || typeof teamId !== "string" || !teamId.trim()) {
    throw new InputValidationError("actor and team are required");
  }
  const request = await getRequestById(repository, input.id);
  if (!request) return null;

  const permitted = mode === "manage" ? canManageRequest : canApproveRequest;
  if (request.teamId !== teamId || !permitted({ actorId: input.actorId.trim(), actorRole, createdBy: request.createdBy })) {
    throw new AuthorizationError("request operation not allowed");
  }
  if (request.version !== expectedVersion) throw new RequestVersionConflictError();
  if (request.version === maxRequestVersion) throw new Error("request version exhausted");
  return request;
}
