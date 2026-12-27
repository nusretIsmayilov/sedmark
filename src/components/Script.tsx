"use client";
import { createContext, use } from "react";
import { asIs, cyrillic } from "@/lib/cyrillic";

const Cyr = createContext(false);
export const ScriptProvider = ({ on, children }: { on: boolean; children: React.ReactNode }) => <Cyr value={on}>{children}</Cyr>;
/** Client komponentlərdə: kuryer kirillə oxuyursa mətni çevirir, yoxsa olduğu kimi qaytarır. */
export const useScript = () => (use(Cyr) ? cyrillic : asIs);
