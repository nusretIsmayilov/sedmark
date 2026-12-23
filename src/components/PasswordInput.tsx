"use client";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export function PasswordInput({ fresh }: { fresh: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <label>Parol{fresh && " (ən azı 8 simvol)"}<span className="eye">
      <input name="password" type={show ? "text" : "password"} minLength={fresh ? 8 : undefined} autoComplete={fresh ? "new-password" : "current-password"} required />
      <button type="button" aria-label={show ? "Parolu gizlət" : "Parolu göstər"} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
    </span></label>
  );
}
