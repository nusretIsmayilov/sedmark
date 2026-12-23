const TITLES: Record<string, string> = { "/admin": "Sifarişlər", "/admin/stores": "Mağazalar", "/admin/couriers": "Kuryerlər", "/admin/stats": "Statistika" };
export const AdminNav = ({ at }: { at: string }) => <h1>{TITLES[at]}</h1>;
