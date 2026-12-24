"use client";
import { Mail, ShoppingBag, Smartphone, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { signIn, signUp } from "@/app/(app)/auth/actions";
import { ActionForm } from "./ActionForm";
import { PasswordInput } from "./PasswordInput";

export function AuthPage({ mode, next, seller, note }: { mode: "login" | "signup"; next: string; seller?: boolean; note?: string }) {
  const [type, setType] = useState(seller ? "seller" : "customer");
  const [method, setMethod] = useState("phone");
  const up = mode === "signup", other = `${up ? "/login" : "/signup"}?next=${encodeURIComponent(next)}`;
  return (
    <section className="band"><div className="auth">
      <h1>{up ? "Qeydiyyat" : "Daxil ol"}</h1>
      {note && <p className="note">{note}</p>}
      {up && <div className="seg big" role="group" aria-label="Hesab növü">
        <button type="button" aria-pressed={type === "customer"} onClick={() => setType("customer")}><ShoppingBag />Alıcıyam</button>
        <button type="button" aria-pressed={type === "seller"} onClick={() => setType("seller")}><Store />Satıcıyam</button>
      </div>}
      {up && <div className="seg" role="group" aria-label="Qeydiyyat üsulu">
        <button type="button" aria-pressed={method === "phone"} onClick={() => setMethod("phone")}><Smartphone />Nömrə ilə</button>
        <button type="button" aria-pressed={method === "email"} onClick={() => setMethod("email")}><Mail />Email ilə</button>
      </div>}
      <ActionForm action={up ? signUp : signIn} submit={up ? "Hesab yarat" : "Daxil ol"}>
        <input type="hidden" name="next" value={next} /><input type="hidden" name="type" value={type} /><input type="hidden" name="method" value={method} />
        {up ? <>
          <label>Ad, soyad<input name="full_name" autoComplete="name" required /></label>
          <label>Mobil nömrə<input name="phone" type="tel" autoComplete="tel" placeholder="050 555 12 34" required /></label>
          {method === "email" && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
        </> : <label>Mobil nömrə və ya email<input name="login" autoComplete="username" autoCapitalize="none" placeholder="050 555 12 34" required /></label>}
        <PasswordInput fresh={up} />
      </ActionForm>
      <p className="mut">{up ? "Hesabın var? " : "Hesabın yoxdur? "}<Link href={other}>{up ? "Daxil ol" : "Qeydiyyatdan keç"}</Link></p>
    </div></section>
  );
}
