"use client";
import { useActionState } from "react";
import { trackOrder } from "@/app/(app)/orders/actions";
import { OrderCard } from "./OrderCard";

export function TrackForm() {
  const [state, run, pending] = useActionState(trackOrder, null);
  return (
    <>
      <form action={run} className="form">
        <div className="two"><label>Sifariş nömrəsi<input name="number" placeholder="SM-1001" required /></label>
          <label>Telefon<input name="phone" type="tel" placeholder="050 555 12 34" required /></label></div>
        <button className="btn" disabled={pending}>{pending ? "Axtarılır…" : "Tap"}</button>
        {state?.error && <p className="err" role="alert">{state.error}</p>}
      </form>
      {state?.order && <OrderCard o={state.order} phone={state.phone} open />}
    </>
  );
}
