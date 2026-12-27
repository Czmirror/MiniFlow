import type { UserRole } from "../../domain/user/User.js";

/** 申請者側の操作（編集・提出・修正・削除）に共通する条件。所属は対象取得時に確認する。 */
export function canManageRequest(input: { actorId: string; actorRole: UserRole; createdBy: string }): boolean {
  return input.actorRole === "Admin" || input.actorId === input.createdBy;
}

export function canApproveRequest(input: { actorId: string; actorRole: UserRole; createdBy: string }): boolean {
  if (input.actorId === input.createdBy) {
    return false;
  }

  return input.actorRole === "Approver" || input.actorRole === "Admin";
}
