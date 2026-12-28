"use client";
import { Check, Pencil, Search } from "lucide-react";
import { useState } from "react";
import { updateStore } from "@/app/(app)/admin/actions";
import { money, STORE_STATUS } from "@/lib/format";
import type { State, Store } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Avatar } from "./Avatar";

type Row = Store & { owner: string; gross: number; returned: number };
// Axtarış: "eli" də "Əli"ni tapsın
const plain = (s: string) => s.toLocaleLowerCase("az").replace(/ə/g, "e").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ğ/g, "g").replace(/ş/g, "s").replace(/ç/g, "c");
const digits = (s: string) => s.replace(/\D/g, "").replace(/^(994|0)/, "");

function Item({ x }: { x: Row }) {
  const [edit, setEdit] = useState(false), [saved, setSaved] = useState(false);
  const save = async (s: State, f: FormData) => { const r = await updateStore(x.id, s, f); if (!r?.error) { setEdit(false); setSaved(true); } return r; };
  const hidden = { name: x.name, spot: x.spot, phone: x.phone, commission: x.commission_pct, status: "approved" };
  return (
    <div className="ocard strow">
      <Avatar name={x.name} path={x.logo_path} size={48} />
      <div className="sti"><h3>{x.name} <span className={`tagst ${x.status}`}>{STORE_STATUS[x.status]}</span></h3>
        <p className="mut">{x.spot}, <a href={`tel:${x.phone}`}>{x.phone}</a>{x.owner && `, sahibi ${x.owner}`}</p>
        <p className="mut">Komissiya {String(x.commission_pct).replace(".", ",")}%. Satış {money(x.gross)}, qaytarma {x.returned} mal.</p>
        {saved && !edit && <p className="okmsg" role="status">Yadda saxlanıldı.</p>}</div>
      <div className="acts">
        {x.status === "pending" && !edit && <ActionForm className="inl" icon={<Check />} action={save} submit="Təsdiqlə" confirm={{ title: `${x.name} təsdiqlənsin?`, text: `Malları saytda görünəcək. Komissiya ${String(x.commission_pct).replace(".", ",")}%, sonra dəyişə bilərsən.`, yes: "Təsdiqlə" }}>{Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</ActionForm>}
        <button type="button" className="btn ghost" aria-expanded={edit} onClick={() => { setEdit(!edit); setSaved(false); }}><Pencil />{edit ? "Bağla" : "Redaktə et"}</button></div>
      {edit && <ActionForm className="form stedit" action={save} submit="Yadda saxla">
        <div className="two"><label>Mağazanın adı<input name="name" defaultValue={x.name} minLength={2} maxLength={80} required /></label><label>Sədərəkdə yeri<input name="spot" defaultValue={x.spot} maxLength={80} required /></label></div>
        <label>Telefon<input name="phone" type="tel" defaultValue={x.phone} required /></label>
        <div className="two"><label>Status<select name="status" defaultValue={x.status}>{Object.entries(STORE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Komissiya, %<input name="commission" inputMode="decimal" defaultValue={x.commission_pct} required /></label></div>
        <small className="mut">Yeni komissiya yalnız bundan sonrakı sifarişlərə aiddir.</small>
      </ActionForm>}
    </div>
  );
}
export function StoreList({ stores }: { stores: Row[] }) {
  const [q, setQ] = useState(""), t = plain(q.trim()), d = digits(q);
  const list = stores.filter((x) => !t || [x.name, x.spot, x.owner].some((s) => plain(s).includes(t)) || (d.length > 2 && digits(x.phone).includes(d)));
  const wait = list.filter((x) => x.status === "pending"), rest = list.filter((x) => x.status !== "pending");
  return (
    <>
      <label className="stq"><Search /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mağaza axtar: ad, yer, telefon" aria-label="Mağaza axtar" /></label>
      {!list.length && <p className="mut">{q ? "Belə mağaza tapılmadı." : "Hələ mağaza yoxdur."}</p>}
      {wait.length > 0 && <><h2>Təsdiq gözləyir: {wait.length}</h2>{wait.map((x) => <Item key={x.id} x={x} />)}</>}
      {rest.length > 0 && <><h2>Mağazalar: {rest.length}</h2>{rest.map((x) => <Item key={x.id} x={x} />)}</>}
    </>
  );
}
