import { Check } from "lucide-react";
import { answerInvite } from "@/app/(app)/shop/staff/actions";
import { db } from "@/lib/supabase/server";
import { ActionForm } from "./ActionForm";

/** Mağaza sahibindən gələn satıcı dəvətləri. */
export async function Invites() {
  const { data } = await (await db()).rpc("my_invites");
  return ((data ?? []) as { store_id: string; name: string }[]).map((s) => (
    <div className="note invite" key={s.store_id}><p><b>{s.name}</b> səni satıcı kimi dəvət edir. Qəbul etsən, hesabın bu mağazanın satıcı hesabı olacaq.</p>
      <div className="acts"><ActionForm className="inl" icon={<Check />} action={answerInvite.bind(null, s.store_id, true)} submit="Qəbul et" /><ActionForm className="inl" ghost action={answerInvite.bind(null, s.store_id, false)} submit="İmtina et" /></div></div>));
}
