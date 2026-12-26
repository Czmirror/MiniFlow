/** 画面で確認した申請だけを却下する。決裁結果と履歴は一括で保存する。 */
import { randomUUID } from "node:crypto";
import type { RequestRepository } from "../ports/RequestRepository.js";
import { loadForMutation, type MutationInput } from "./loadForMutation.js";

/** 不在はnull。認可・版・遷移のいずれかが不正なら保存しない。 */
export async function rejectRequest(repository: RequestRepository, input: MutationInput & { reason?: string }) {
  const request = await loadForMutation(repository, input, "decide");
  if (!request) return null;

  const result = request.reject({
    actorId: input.actorId.trim(),
    approvalId: randomUUID(),
    reason: input.reason
  });
  return repository.reject(result.request, result.approval);
}
