/** Draftの編集内容を検証して保存する。空白の指定値はドメインの一般例外に達する前に400で拒否する。 */
import { InputValidationError } from "../errors/InputValidationError.js";
import type { RequestRepository } from "../ports/RequestRepository.js";
import { loadForMutation, type MutationInput } from "./loadForMutation.js";

export type UpdateRequestInput = MutationInput & {
  title?: string;
  body?: string;
};

/** 変更項目を限定し、認可・照合した下書きの未指定項目は維持する。 */
export async function updateRequest(repository: RequestRepository, input: UpdateRequestInput) {
  if (typeof input.title !== "string" && typeof input.body !== "string") {
    throw new InputValidationError("title or body is required");
  }

  for (const [field, value] of [["title", input.title], ["body", input.body]] as const) {
    if (value !== undefined && (typeof value !== "string" || !value.trim())) {
      throw new InputValidationError(`${field} must not be empty`);
    }
  }

  const request = await loadForMutation(repository, input, "manage");
  if (!request) {
    return null;
  }

  const nextRequest = request.update({
    title: typeof input.title === "string" ? input.title : undefined,
    body: typeof input.body === "string" ? input.body : undefined
  });

  return repository.update(nextRequest);
}
