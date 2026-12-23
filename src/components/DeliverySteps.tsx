"use client";
import { useState } from "react";
import { deliver, pay, pickup } from "@/app/courier/actions";
import { itemLabel, money } from "@/lib/format";
import type { Delivery } from "@/lib/types";
import { ActionForm } from "./ActionForm";

/** Kuryerin növbəti addımı: götür, təhvil ver, ödəniş al. */
export function DeliverySteps({ o }: { o: Delivery }) {
  const [back, setBack] = useState<string[]>([]);
  if (o.status === "confirmed") {
    const stores = [...new Map(o.items.map((i) => [i.store_id, i]))];
    return <><p className="stepn">1-ci addım: malı mağazadan götür</p>{stores.map(([id, s]) => {
      const mine = o.items.filter((i) => i.store_id === id);
      return <div className="ln it" key={id}><span><b>{s.store}</b>, {s.spot}, <a href={`tel:${s.store_phone}`}>{s.store_phone}</a>{mine.map((i) => <span key={i.id}><br />{itemLabel(i)} × {i.qty}</span>)}</span>
        {mine.every((i) => i.picked) ? <b className="okmsg">Götürüldü</b> : <ActionForm className="inl" action={pickup.bind(null, o.id, id)} submit="Təhvil aldım" />}</div>;
    })}</>;
  }
  if (o.status === "on_the_way") {
    const kept = o.items.filter((i) => !back.includes(i.id));
    const due = kept.reduce((a, i) => a + i.unit_price * i.qty, 0) + o.delivery_fee;
    return <><p className="stepn">2-ci addım: müştəriyə təhvil ver</p><p className="mut">Müştərinin götürmədiyi malın işarəsini sil.</p>
      <ActionForm className="stepf" action={deliver.bind(null, o.id)} submit={kept.length ? "Müştəriyə təhvil verdim" : "Müştəri hamısını qaytardı"}>
        {o.items.map((i) => <label className="keep" key={i.id}><input type="checkbox" name="kept" value={i.id} checked={!back.includes(i.id)} onChange={(e) => setBack(e.target.checked ? back.filter((x) => x !== i.id) : [...back, i.id])} /><span>{itemLabel(i)} × {i.qty}</span><span className="nw">{money(i.unit_price * i.qty)}</span></label>)}
        <p className="due">Alınacaq: {money(due)}</p>
      </ActionForm></>;
  }
  return <><p className="stepn">3-cü addım: ödənişi al</p><p className="due">{money(o.total)}</p>
    <div className="acts"><ActionForm className="inl" action={pay.bind(null, o.id, "cash")} submit="Nağd aldım" /><ActionForm className="inl" action={pay.bind(null, o.id, "card")} submit="Kartla ödədi" />
      {o.status === "returned" && <ActionForm className="inl" ghost action={pay.bind(null, o.id, null)} submit="Ödəmədi" />}</div></>;
}
