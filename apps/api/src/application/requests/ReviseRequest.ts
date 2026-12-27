/** 画面で確認した申請だけを下書きへの差し戻しする。状態の可否は申請自身が判定する。 */
import type { RequestRepository } from "../ports/RequestRepository.js";
import { loadForMutation, type MutationInput } from "./loadForMutation.js";

/** 不在はnull。認可・版・遷移のいずれかが不正なら保存しない。 */
export async function reviseRequest(repository: RequestRepository, input: MutationInput) {
  const request = await loadForMutation(repository, input, "manage");
  if (!request) return null;
  return repository.update(request.revise());
}
