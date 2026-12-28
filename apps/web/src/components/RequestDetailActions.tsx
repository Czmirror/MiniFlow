/** 詳細APIで許可された操作だけを表示する。通信・更新の排他は親が担当する。 */
import React from "react";
import type { AuthUserDto, RequestDto, RequestPermissions } from "@miniflow/shared";
import type { Labels } from "../lib/messages";
import { RequestActionGuidance } from "./RequestActionGuidance";
import type { Reference } from "../lib/requestConflict";
import type { RequestEditForm } from "../lib/requestEditor";

/** 再編集の確認中は提出を止め、実行イベントを親へ返す。サーバーの認可は代替しない。 */
export function RequestDetailActions({ labels, request, currentUser, permissions, loading, editForm, reference, decisionReason, onSubmitRequest, onReviseRequest, onDecision, onDecisionReasonChange }: {
  permissions?: RequestPermissions;
  labels: Labels; request: RequestDto; currentUser: AuthUserDto; loading: boolean; editForm: RequestEditForm; reference?: Reference | null; decisionReason: string;
  onSubmitRequest: (input?: RequestEditForm) => void; onReviseRequest: () => void;
  onDecision: (action: "approve" | "reject") => void; onDecisionReasonChange: (reason: string) => void;
}) {
  const needsReview = !!reference && editForm.title === request.title && editForm.body === request.body;
  return <section className="detail-actions" aria-label={labels.nextAction}>
    <h3>{labels.nextAction}</h3>
    {permissions?.canSubmit ? (
      <aside className="decision-panel">
        <h4>{labels.submitRequest}</h4>
        <p>{needsReview ? labels.reviewBeforeSubmit : labels.draftSubmitHelp}</p>
        <button
          className="button primary"
          type="button"
          disabled={loading || needsReview}
          onClick={() => void onSubmitRequest(editForm)}
        >
          {loading ? labels.submittingRequest : labels.submitRequest}
        </button>
      </aside>
    ) : permissions?.canRevise ? (
      <aside className="decision-panel">
        <h4>{labels.reviseRequest}</h4>
        <p>{labels.rejectedReviseHelp}</p>
        <button className="button primary" type="button" disabled={loading} onClick={() => void onReviseRequest()}>
          {loading ? labels.revisingRequest : labels.reviseRequest}
        </button>
      </aside>
    ) : permissions?.canApprove || permissions?.canReject ? (
      <aside className="decision-panel">
        <h4>{labels.approval}</h4>
        <label className="field">
          <span>{labels.reason}</span>
          <textarea
            disabled={loading}
            rows={5}
            value={decisionReason}
            onChange={(event) => onDecisionReasonChange(event.target.value)}
          />
        </label>
        <div className="decision-actions">
          {permissions.canApprove && <button
            className="button approve"
            type="button"
            disabled={loading}
            onClick={() => void onDecision("approve")}
          >
            {labels.approve}
          </button>}
          {permissions.canReject && <button
            className="button reject"
            type="button"
            disabled={loading}
            onClick={() => void onDecision("reject")}
          >
            {labels.reject}
          </button>}
        </div>
      </aside>
    ) : (
      <RequestActionGuidance labels={labels} request={request} user={currentUser} />
    )}
  </section>;
}
