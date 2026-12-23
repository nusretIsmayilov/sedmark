import Link from "next/link";

const PAGES = [["/admin", "Sifarişlər"], ["/admin/stores", "Mağazalar"], ["/admin/couriers", "Kuryerlər"], ["/admin/stats", "Statistika"]];
export const AdminNav = ({ at }: { at: string }) => (
  <><h1>Admin panel</h1><nav className="tabs" aria-label="Admin bölmələri">{PAGES.map(([href, name]) => <Link key={href} className="chip" aria-current={href === at} href={href}>{name}</Link>)}</nav></>
);
