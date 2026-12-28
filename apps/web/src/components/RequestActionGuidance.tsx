/** 詳細で操作がない理由を日英で案内する。操作の許可は決めない。 */
import React from "react";
import type { AuthUserDto, RequestDto } from "@miniflow/shared";
import type { Labels } from "../lib/messages";

type Props = { request: RequestDto; user: AuthUserDto; labels: Labels };

function guidance({ request, user, labels }: Props) {
  switch (request.status) {
    case "Approved": return [labels.complete, labels.approvedRequestHelp, "done"];
    case "Deleted": return [labels.deleted, labels.deletedHelp, "readonly"];
    case "Pending":
      return request.createdBy === user.id && user.role !== "Applicant"
        ? [labels.anotherReviewer, labels.ownRequestApprovalHidden, "waiting"]
        : [labels.pendingApprovals, labels.pendingApprovalHelp, "waiting"];
    default: return [labels.readOnly, labels.readOnlyHelp, "readonly"];
  }
}

/** 操作不能は正常な業務状態なのでエラー通知とは区別する。 */
export function RequestActionGuidance(props: Props) {
  const [title, message, tone] = guidance(props);
  return <aside className="decision-panel guidance" data-tone={tone}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d={tone === "done" ? "M8 12l3 3 5-6" : tone === "waiting" ? "M12 7v5l3 2" : "M12 11v5m0-9v.3"} />
    </svg>
    <h4>{title}</h4>
    <p>{message}</p>
  </aside>;
}
