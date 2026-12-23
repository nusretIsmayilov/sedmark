"use client";
import { useEffect, useRef } from "react";
import { browserDb } from "@/lib/supabase/client";

/** Emaildəki linkdən gələn sessiyanı bu brauzerdə açır və profilə keçir. */
export function Welcome() {
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const h = new URLSearchParams(location.hash.slice(1));
    const access_token = h.get("access_token"), refresh_token = h.get("refresh_token");
    history.replaceState(null, "", location.pathname);
    (async () => {
      const auth = browserDb().auth;
      // Artıq başqa hesabla giriş varsa, link onu səssizcə dəyişməsin.
      if ((await auth.getUser()).data.user) return location.replace("/profile");
      if (!access_token || !refresh_token) return location.replace("/login?link=1");
      const { error } = await auth.setSession({ access_token, refresh_token });
      location.replace(error ? "/login?tesdiq=1" : "/profile?yeni=1");
    })().catch(() => location.replace("/login?tesdiq=1"));
  }, []);
  return <p className="muted" role="status">Hesabın açılır…</p>;
}
