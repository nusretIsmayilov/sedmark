import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { OrderCard } from "@/components/OrderCard";
import { TrackForm } from "@/components/TrackForm";
import { shopperOnly } from "@/lib/auth";
import { myOrders } from "@/lib/orders";

export const metadata: Metadata = { title: "Sifarişlərim" };

export default async function Page({ searchParams }: { searchParams: Promise<{ yeni?: string }> }) {
  const user = await shopperOnly(), orders = await myOrders(), { yeni } = await searchParams;
  const open = (s: string) => ["new", "confirmed", "on_the_way"].includes(s);
  return (
    <section className="wrap page narrow">
      <AutoRefresh />
      <h1>{user ? "Sifarişlərim" : "Sifarişi izlə"}</h1>
      {yeni && orders[0] && <p className="note">Sifariş {orders[0].number} qəbul edildi. Mağaza malı yoxlayır, vəziyyəti burada izlə.</p>}
      {user && !orders.length && <div className="empty"><p>Hələ sifarişin yoxdur.</p><Link className="btn" href="/">Məhsullara bax</Link></div>}
      {orders.map((o, i) => <OrderCard key={o.id} o={o} open={i === 0 || open(o.status)} />)}
      <details className="find2" open={!user && !orders.length}><summary>Başqa sifarişi nömrə ilə tap</summary><TrackForm /></details>
    </section>
  );
}
