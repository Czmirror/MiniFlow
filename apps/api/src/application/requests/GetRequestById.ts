/** 詳細と更新で同じチーム境界を使い、別チームの存在を応答で区別しない。 */
import { InputValidationError } from "../errors/InputValidationError.js";
import type { RequestRepository } from "../ports/RequestRepository.js";

/** 認証済みの所属内だけを返す。不在・所属外はnull。 */
export async function getRequestById(repository: RequestRepository, id: string, teamId: string) {
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new InputValidationError("request id is required");
  }

  const request = await repository.findById(id.trim());
  return request && teamId && request.teamId === teamId ? request : null;
}
