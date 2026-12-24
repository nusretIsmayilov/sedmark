"use client";
import { Search } from "lucide-react";
import { usePathname } from "next/navigation";

/** Ümumi kataloqda axtarır. Mağazam bölməsində gizlidir: orada yalnız öz mallarında axtarış var. */
export function HeaderSearch() {
  if (usePathname().startsWith("/shop")) return <span className="find" />;
  return <form className="find" action="/axtar" role="search"><Search /><input name="q" type="search" placeholder="Məhsul axtar: köynək, qazan, qulaqlıq" aria-label="Məhsul axtar" /><button aria-label="Axtar"><Search /></button></form>;
}
