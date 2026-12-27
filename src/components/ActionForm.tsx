"use client";
import { TriangleAlert, CircleQuestionMark } from "lucide-react";
import { useActionState, useRef } from "react";
import type { State } from "@/lib/types";
import { useScript } from "./Script";

export type Confirm = { title: string; text?: string; yes: string; danger?: boolean; reasons?: string[] };
/** Server action forması: xəta, gözləmə vəziyyəti və istəyə görə saytın öz təsdiq pəncərəsi. */
export function ActionForm({ action, submit, children, className, ghost, danger, disabled, confirm, icon }: {
  action: (s: State, f: FormData) => Promise<State>; submit: string; children?: React.ReactNode; className?: string;
  ghost?: boolean; danger?: boolean; disabled?: boolean; confirm?: Confirm; icon?: React.ReactNode;
}) {
  const t = useScript();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, run, pending] = useActionState(async (s: State, f: FormData) => {
    const result = await action(s, f);
    if (!result?.error) dialog.current?.close();
    return result;
  }, null);
  const look = `btn${ghost ? " ghost" : ""}${danger ? " danger" : ""}`;
  const error = state?.error && <p className="err" role="alert">{state.error}</p>;
  return t(
    <form action={run} className={className ?? "form"} onSubmit={(e) => { if (confirm && !dialog.current?.open) { e.preventDefault(); dialog.current?.showModal(); } }}>
      {children}
      <button className={look} disabled={pending || disabled}>{icon}{pending ? "Gözlə…" : submit}</button>
      {!confirm && error}
      {confirm && <dialog ref={dialog} className="alert" aria-label={confirm.title} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className="alertb">
          <span className={confirm.danger ? "alerti danger" : "alerti"}>{confirm.danger ? <TriangleAlert /> : <CircleQuestionMark />}</span>
          <h2>{confirm.title}</h2>
          {confirm.text && <p className="mut">{confirm.text}</p>}
          {confirm.reasons && <div className="reasons">
            {confirm.reasons.map((r) => <label key={r}><input type="radio" name="reason" value={r} /><span>{r}</span></label>)}
            <textarea name="reason_text" rows={2} maxLength={250} placeholder="Ətraflı yaz (istəyə görə)" aria-label="Səbəb" />
          </div>}
          {error}
          <div className="alertx">
            <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>Geri</button>
            <button className={confirm.danger ? "btn danger" : "btn"} disabled={pending}>{pending ? "Gözlə…" : confirm.yes}</button>
          </div>
        </div>
      </dialog>}
      {state?.ok && <p className="okmsg" role="status">{state.ok}</p>}
    </form>
  );
}
