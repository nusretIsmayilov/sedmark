import Link from "next/link";
import { signIn, signUp } from "@/app/auth/actions";
import { ActionForm } from "./ActionForm";

export function AuthPage({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const up = mode === "signup";
  const other = `${up ? "/login" : "/signup"}?next=${encodeURIComponent(next)}`;
  return (
    <section className="band narrow">
      <h1>{up ? "Qeydiyyat" : "Daxil ol"}</h1>
      <ActionForm action={up ? signUp : signIn} submit={up ? "Hesab yarat" : "Daxil ol"}>
        <input type="hidden" name="next" value={next} />
        {up && <>
          <label>Ad, soyad<input name="full_name" autoComplete="name" required /></label>
          <label>Telefon<input name="phone" type="tel" autoComplete="tel" placeholder="050 555 12 34" required /></label>
        </>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Parol<input name="password" type="password" minLength={up ? 8 : undefined} autoComplete={up ? "new-password" : "current-password"} required /></label>
      </ActionForm>
      <p className="mut">{up ? "Hesabın var? " : "Hesabın yoxdur? "}<Link href={other}>{up ? "Daxil ol" : "Qeydiyyatdan keç"}</Link></p>
    </section>
  );
}
