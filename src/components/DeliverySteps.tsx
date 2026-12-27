"use client";
import { Banknote, Check, CreditCard, HandCoins, PackageCheck, Phone, Undo2 } from "lucide-react";
import { useState } from "react";
import { deliver, pay, pickup, returnToStore, seenCancel } from "@/app/(app)/courier/actions";
import { itemLabel, money } from "@/lib/format";
import type { Delivery, DeliveryItem } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Thumb } from "./OrderCard";
import { useScript } from "./Script";

const byStore = (items: DeliveryItem[]) => [...new Map(items.map((i) => [i.store_id, i]))].map(([id, s]) => ({ id, s, items: items.filter((i) => i.store_id === id) }));
export const toReturn = (o: Delivery) => o.items.filter((i) => i.picked && !i.back && (i.outcome === "returned" || i.outcome === "cancelled"));

function StoreBox({ s, items, children }: { s: DeliveryItem; items: DeliveryItem[]; children: React.ReactNode }) {
  const t = useScript();
  return t(
    <div className="sbox"><div className="ln"><span><b>{s.store}</b><small className="mut">{s.spot}</small></span><a className="ico" href={`tel:${s.store_phone}`} aria-label={`${s.store}: zəng et`}><Phone /></a></div>
      {items.map((i) => <div className="oi" key={i.id}><Thumb path={i.image_path} /><span><b>{itemLabel(i)}</b><small className="mut">{i.qty} ədəd</small></span></div>)}{children}</div>);
}
/** Kuryerin növbəti addımı: götür, təhvil ver, ödəniş al. Ləğv və qaytarmada malı mağazaya apar. */
export function DeliverySteps({ o }: { o: Delivery }) {
  const t = useScript(), [back, setBack] = useState<string[]>([]);
  const returns = toReturn(o);
  const giveBack = byStore(returns).map(({ id, s, items }) => <StoreBox key={id} s={s} items={items}><ActionForm className="stepf" icon={<Undo2 />} action={returnToStore.bind(null, o.id, id)} submit="Mağazaya qaytardım" /></StoreBox>);
  if (o.status === "cancelled") return returns.length ? t(<><p className="stepn">Müştəriyə aparma. Malı mağazaya qaytar:</p>{giveBack}</>)
    : <ActionForm className="stepf" icon={<Check />} action={seenCancel.bind(null, o.id)} submit="Gördüm, siyahıdan sil" />;
  if (o.status === "confirmed") return <>{byStore(o.items).map(({ id, s, items }) => (
    <StoreBox key={id} s={s} items={items}>{items.every((i) => i.picked) ? t(<p className="okmsg"><Check />Götürüldü</p>) : <ActionForm className="stepf" icon={<PackageCheck />} action={pickup.bind(null, o.id, id)} submit="Malı təhvil aldım" />}</StoreBox>))}</>;
  if (o.status === "on_the_way") {
    // Dəstdən bir mal qaytarılsa, qalanları adi qiymətə keçir (baza da belə hesablayır)
    const broken = new Set(o.items.filter((i) => back.includes(i.id) && i.bundle_group).map((i) => i.bundle_group));
    const priceOf = (i: DeliveryItem) => (broken.has(i.bundle_group) && i.list_price !== null ? i.list_price : i.unit_price);
    const kept = o.items.filter((i) => !back.includes(i.id)), due = kept.reduce((a, i) => a + priceOf(i) * i.qty, 0) + o.delivery_fee;
    return t(<><p className="mut">Müştərinin götürmədiyi malın işarəsini sil.</p>
      <ActionForm className="stepf" icon={<HandCoins />} action={deliver.bind(null, o.id)} submit={kept.length ? "Müştəriyə təhvil verdim" : "Müştəri hamısını qaytardı"}
        confirm={{ title: kept.length ? `${kept.length} mal təhvil verildi?` : "Bütün mallar qaytarıldı?", text: `Müştəridən alınacaq: ${money(due)}. Bu addım geri qaytarılmır.`, yes: "Bəli" }}>
        {o.items.map((i) => <label className="keep" key={i.id}><input type="checkbox" name="kept" value={i.id} checked={!back.includes(i.id)} onChange={(e) => setBack(e.target.checked ? back.filter((x) => x !== i.id) : [...back, i.id])} /><Thumb path={i.image_path} size={44} /><span>{itemLabel(i)} × {i.qty}{i.bundle_name && <small className="mut db">Dəst: {i.bundle_name}</small>}</span><span className="nw">{money(priceOf(i) * i.qty)}</span></label>)}
        {kept.some((i) => broken.has(i.bundle_group)) && <p className="note">Dəst pozuldu, qalan mallar adi qiymətə keçdi. Bunu müştəriyə de.</p>}
        <p className="due">Alınacaq: {money(due)}</p>
      </ActionForm></>);
  }
  return t(<>{!o.paid && <><p className="due">Müştəridən al: {money(o.total)}</p>
    <div className="acts pay"><ActionForm className="inl" icon={<Banknote />} action={pay.bind(null, o.id, "cash")} submit="Nağd aldım" /><ActionForm className="inl" icon={<CreditCard />} action={pay.bind(null, o.id, "card")} submit="Kartla ödədi" />
      {o.status === "returned" && <ActionForm className="inl" ghost action={pay.bind(null, o.id, null)} submit="Ödəmədi" />}</div></>}
    {returns.length > 0 && <><p className="stepn">Qaytarılan malı mağazaya apar:</p>{giveBack}</>}</>);
}
