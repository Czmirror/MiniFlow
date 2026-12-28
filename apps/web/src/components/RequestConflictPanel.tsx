/** 申請詳細の競合時に、保存済みの内容と手元の入力を分けて表示する。更新操作は持たない。 */
import React, { useEffect, useRef } from "react";
import type { AuthUserDto } from "@miniflow/shared";
import type { Labels } from "../lib/messages";
import { type Comparison, type Reference } from "../lib/requestConflict";
import { formatDate } from "../lib/displayFormat";
import { requestDetailPresentation } from "../lib/requestDetailPresentation";
import { StatusBadge } from "./StatusBadge";
import { RequestApprovalHistory } from "./RequestApprovalHistory";

const icons = {
  alert: "M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v4m0 4h.01",
  edit: "m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4M13 20h8",
  saved: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6",
  next: "M5 12h14m-6-6 6 6-6 6"
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

/** 再編集や取得失敗でも入力を参照できる。生の文字列をHTMLとして解釈しない。 */
export function InputReference({ labels, input }: { labels: Labels; input: Reference }) {
  return <aside className="input-reference">
    <h3>{labels.referenceTitle}</h3>
    {input.draft && <><strong>{input.draft.title || labels.emptyValue}</strong><p>{input.draft.body || labels.emptyValue}</p></>}
    {input.reason && <><strong>{labels.reason}</strong><p>{input.reason}</p></>}
    {input.original && <details><summary>{labels.originalInput}</summary>
      <strong>{input.original.title || labels.emptyValue}</strong><p>{input.original.body || labels.emptyValue}</p>
    </details>}
  </aside>;
}

type Props = {
  labels: Labels; comparison: Comparison; currentUser: AuthUserDto; disabled: boolean;
  onRetry: () => void; onBack: () => void; onAccept: (keepReference: boolean) => void;
};

/** 確認後に親へ渡すのは、入力を参照用に残すかどうかだけ。再送は行わない。 */
export function RequestConflictPanel({ labels, comparison, currentUser, disabled, onRetry, onBack, onAccept }: Props) {
  const notice = useRef<HTMLDivElement>(null);
  const discard = useRef<HTMLDialogElement>(null);
  const { input, issue, phase } = comparison;
  useEffect(() => { notice.current?.focus(); }, [phase]);
  const latest = comparison.phase === "ready" ? comparison.latest : null;
  const request = latest?.request;
  const draft = input?.draft;
  const canResume = !!latest?.permissions.canEdit && latest.request.teamId === currentUser.teamId && !!draft;
  const fields = ["title", "body"] as const;
  const differences = fields.filter(field => request && draft && request[field] !== draft[field]);
  const warning = {
    conflict: draft ? labels.conflictTitle : labels.actionConflict,
    unknown: labels.unknownResult,
    denied: labels.accessDenied,
    savedNotSubmitted: labels.savedNotSubmitted,
    savedSubmitUnknown: labels.createSubmitUnconfirmed
  }[issue];

  return <div className="screen-grid request-detail conflict">
    {request && <header className="detail-header">
      <div><p className="eyebrow">{labels.requestDetail}</p><h2>{request.title}</h2><span className="detail-id">{request.id}</span></div>
      <StatusBadge labels={labels} status={request.status} />
    </header>}
    <div className="conflict-notice" ref={notice} tabIndex={-1} role="status">
      <Icon name="alert" />
      <div><h3>{warning}</h3><p>{input ? labels.compareHelp : labels.reviewHelp}</p></div>
    </div>
    {request && latest ? <>
      <section className="comparison">
        <header>
          <h3>{draft ? labels.compareTitle : labels.savedLatest}</h3>
          {draft && <span>{differences.length ? labels.differentFields + differences.map(key => labels[key]).join(" / ") : labels.sameContent}</span>}
        </header>
        <div className="compare-fields">
          {fields.map(field => {
            const changed = differences.includes(field);
            return <section key={field}>
              <h4>{labels[field]} {draft && <span className={changed ? "different" : ""}>{changed ? labels.differentContent : labels.sameContent}</span>}</h4>
              {draft && changed ? <div className="compare-pair">
                <div className="compare-version latest">
                  <header><Icon name="saved" /><div><strong>{labels.savedLatest}</strong><small>{labels.updated} {formatDate(request.updatedAt)}</small></div></header>
                  <p>{request[field]}</p>
                </div>
                <div className="compare-version">
                  <header><Icon name="edit" /><div><strong>{labels.yourInput}</strong><small>{labels.localOnly}</small></div></header>
                  <p>{draft[field] || labels.emptyValue}</p>
                </div>
              </div> : <p>{request[field]}</p>}
            </section>;
          })}
          {input?.reason && <InputReference labels={labels} input={input} />}
          {input?.original && <InputReference labels={labels} input={{ original: input.original }} />}
        </div>
        <footer>
          <div><strong>{labels.noWrite}</strong>
            {draft && <p>{canResume ? labels.referenceHint : labels.readOnlyLatest}</p>}
          </div>
          <div className="compare-buttons">
            {input && <button className="button secondary" disabled={disabled} type="button" onClick={() => discard.current?.showModal()}>{labels.discardMine}</button>}
            {(!input || canResume) && <button className="button primary" disabled={disabled} type="button" onClick={() => onAccept(canResume)}>
              {canResume ? labels.editLatest : labels.openLatest}<Icon name="next" />
            </button>}
          </div>
        </footer>
      </section>
      <div className="compare-meta">
        <section><h3>{labels.requestInfo}</h3>
          <dl><dt>{labels.team}</dt><dd>{request.teamId}</dd>
            <dt>{labels.requester}</dt><dd>{request.createdBy}</dd>
            <dt>{labels.created}</dt><dd>{formatDate(request.createdAt)}</dd>
            <dt>{labels.updated}</dt><dd>{formatDate(request.updatedAt)}</dd></dl>
        </section>
        <RequestApprovalHistory comparing labels={labels} history={requestDetailPresentation(request.status, latest.approvals).history} />
      </div>
      <dialog className="request-leave-dialog" ref={discard} aria-labelledby="discard-title" aria-describedby="discard-help">
        <form method="dialog" className="stack">
          <h2 id="discard-title">{labels.discardTitle}</h2>
          <p id="discard-help">{labels.discardWarning}</p>
          <div className="form-actions">
            <button className="button secondary" type="submit" autoFocus>{labels.cancel}</button>
            <button className="button reject" type="button" onClick={() => { discard.current?.close(); onAccept(false); }}>{labels.discardShow}</button>
          </div>
        </form>
      </dialog>
    </> : <section className="stack" aria-busy={phase === "checking"}>
      <p role="status">{phase === "checking" ? labels.checkLatest : phase === "missing" ? labels.missingRequest : labels.checkFailed}</p>
      {phase === "failed" && <button className="button primary" type="button" disabled={disabled} onClick={onRetry}>{labels.retryLatest}</button>}
      {input && <InputReference labels={labels} input={input} />}
    </section>}
    <footer className="detail-footer"><button className="button quiet" type="button" disabled={disabled} onClick={onBack}>{labels.back}</button></footer>
  </div>;
}
