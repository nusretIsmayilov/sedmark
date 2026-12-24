import { Check, Phone, UserPlus, X } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Avatar } from "@/components/Avatar";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import { inviteStaff, removeStaff } from "./actions";

export const metadata: Metadata = { title: "Satıcılar" };
type Row = { user_id: string; login: string; full_name: string | null; phone: string | null; accepted: boolean };

export default async function Page() {
  const store = await requireOwner("/shop/staff");
  const { data, error } = await (await db()).rpc("staff_list");
  if (error) throw new Error(error.message);
  const rows = data as Row[];
  return (
    <section className="wrap page narrow">
      <h1>Satıcılar</h1>
      <ActionForm action={inviteStaff} submit="Dəvət et" icon={<UserPlus />} className="form box">
        <label>Satıcının nömrəsi və ya emaili<input name="login" placeholder="050 555 12 34" required /></label>
        <p className="mut">Əvvəlcə satıcı saytda qeydiyyatdan keçir, sonra dəvəti profilində qəbul edir.</p>
      </ActionForm>
      {rows.map((r) => { const name = r.full_name ?? r.login; return (
        <div className="ocard oi" key={r.user_id}><Avatar name={name} size={48} /><span><b>{name}</b><small className={r.accepted ? "state" : "mut"}>{r.accepted ? "Satıcı" : "Dəvəti hələ qəbul etməyib"}</small></span>
          <div className="acts">{r.phone && <a className="btn ghost" href={`tel:${r.phone}`}><Phone />Zəng</a>}
            <ActionForm className="inl" ghost danger action={removeStaff.bind(null, store.id, r.user_id)} submit={r.accepted ? "Çıxar" : "Dəvəti sil"} confirm={{ title: r.accepted ? "Satıcını çıxarırsan?" : "Dəvət silinsin?", text: r.accepted ? `${name} mağazanı daha görməyəcək.` : name, yes: r.accepted ? "Çıxar" : "Sil", danger: true }} /></div></div>); })}
      <h2>Kim nə edə bilər</h2>
      <div className="scroll fit"><table className="perm"><thead><tr><th /><th>Sahib</th><th>Satıcı</th></tr></thead><tbody>
        {([["Sifarişi təsdiqləmək, ləğv etmək", 1], ["Mal əlavə etmək, stok, şəkil", 1], ["Malı arxivə atmaq", 1], ["Mövcud malın qiymətini dəyişmək", 0], ["Dəst yaratmaq", 0], ["Statistika və ödənişlər", 0], ["Mağazanın adı, yeri, şəkli", 0], ["Satıcı dəvət etmək", 0]] as const).map(([t, y]) => (
          <tr key={t}><td>{t}</td><td><Check aria-label="Bəli" /></td><td>{y ? <Check aria-label="Bəli" /> : <X aria-label="Xeyr" />}</td></tr>))}
      </tbody></table></div>
    </section>
  );
}
