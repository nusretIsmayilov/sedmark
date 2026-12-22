"use client";
import { useActionState } from "react";
import type { State } from "@/lib/types";

/** Server action-ı xəta/uğur mesajı və gözləmə vəziyyəti ilə göstərən forma. */
export function ActionForm({ action, submit, children, className, ghost }: {
  action: (s: State, f: FormData) => Promise<State>; submit: string; children?: React.ReactNode; className?: string; ghost?: boolean;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className ?? "form"}>
      {children}
      <button className={ghost ? "btn ghost" : "btn"} disabled={pending}>{pending ? "Gözlə…" : submit}</button>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      {state?.ok && <p className="okmsg" role="status">{state.ok}</p>}
    </form>
  );
}
