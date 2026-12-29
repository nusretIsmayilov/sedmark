/* eslint-disable @next/next/no-img-element */
import { Bike, CircleX, ClipboardCheck, House, MapPin, Package, Phone, Store, Undo2, Wallet } from "lucide-react";
import { cancelMyOrder } from "@/app/(app)/orders/actions";
import { CANCEL_BY, dateTime, imageUrl, thumbPath, itemLabel, money, ORDER_STATUS, PAYMENT } from "@/lib/format";
import { REASONS } from "@/lib/reason";
import type { OrderStatus, TrackedOrder } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Avatar } from "./Avatar";

export const Thumb = ({ path, size = 56 }: { path: string | null; size?: number }) => (
  <span className="th" style={{ width: size, height: size }}>{path ? <img src={imageUrl(thumbPath(path))} alt="" loading="lazy" /> : <Package />}</span>
);
type Step = { icon: React.ReactNode; title: string; text: string; time?: string | null; bad?: boolean };

export function OrderCard({ o, phone = "", open }: { o: TrackedOrder; phone?: string; open?: boolean }) {
  // Eyni status təkrar ola bilər (mağaza malı ləğv etdikdə), sonuncu vaxt götürülür
  const at = (s: OrderStatus) => o.history.filter((h) => h.status === s).map((h) => h.created_at).sort().at(-1) ?? null;
  const live = ["new", "confirmed", "on_the_way"].includes(o.status), end = o.status === "returned";
  const steps: Step[] = [
    { icon: <ClipboardCheck />, title: "Sifariş qəbul edildi", text: "Mağaza malın olduğunu yoxlayır.", time: at("new") },
    { icon: <Store />, title: "Mağaza təsdiqlədi", text: o.assigned_at ? `Kuryer təyin olundu${o.courier?.full_name ? `: ${o.courier.full_name}` : ""}.` : "Mal hazırlanır, kuryer təyin olunur.", time: at("confirmed") },
    { icon: <Bike />, title: "Kuryer yoldadır", text: "Malı götürüb sənə gəlir. Qapıda 10 dəqiqə yoxlaya bilərsən.", time: at("on_the_way") },
    end ? { icon: <Undo2 />, title: "Qaytarıldı", text: "Malları qapıda qaytardın, onlar üçün pul ödəmirsən.", time: at("returned") } : { icon: <House />, title: "Təhvil verildi", text: o.items.some((i) => i.outcome === "returned") ? "Götürdüyün mallar səndədir, qalanını kuryer mağazaya qaytarır." : "Mallar səndədir.", time: at("delivered") },
    { icon: <Wallet />, title: "Ödəniş alındı", text: end ? "Mal pulu alınmır, yalnız çatdırılma haqqı." : `${money(o.total)}, ${PAYMENT[o.payment]}`, time: o.paid_at },
  ];
  const now = o.paid_at ? 4 : { new: 0, confirmed: 1, on_the_way: 2, delivered: 3, returned: 3, cancelled: -1 }[o.status];
  const shown: Step[] = o.status === "cancelled"
    ? [steps[0], ...(at("confirmed") ? [steps[1]] : []), ...(at("on_the_way") ? [steps[2]] : []), { icon: <CircleX />, title: `Ləğv edildi: ${o.cancel_by ? CANCEL_BY[o.cancel_by] : ""}`, text: o.cancel_reason ?? "", time: at("cancelled"), bad: true }] : steps;
  return (
    <details className="ocard" open={open}>
      <summary><span className="ths">{o.items.slice(0, 3).map((i) => <Thumb key={i.id} path={i.image_path} />)}</span>
        <span className="osum"><b>{o.number}</b><small className="mut">{dateTime(o.created_at)}, {money(o.total)}</small></span><b className={`pill ${o.status}`}>{ORDER_STATUS[o.status]}</b></summary>
      <ol className="tl">{shown.map((s, i) => (
        <li key={s.title} className={s.bad ? "bad" : now === -1 || i < now ? "on" : i === now ? "on now" : ""}><span className="tli">{s.icon}</span><div><b>{s.title}</b>{(now === -1 || i <= now) && <><p>{s.text}</p>{s.time && <time>{dateTime(s.time)}</time>}</>}</div></li>))}</ol>
      {o.status === "on_the_way" && o.courier?.avatar_path && <div className="who"><Avatar name={o.courier.full_name ?? "K"} path={o.courier.avatar_path} bucket="avatars" size={56} /><p><b>{o.courier.full_name}</b><br /><span className="mut">Kuryerin, malı o gətirir</span></p></div>}
      {o.status === "on_the_way" && o.courier?.phone && <a className="btn yel wide" href={`tel:${o.courier.phone}`}><Phone />Kuryerə zəng et: {o.courier.full_name}</a>}
      <div className="olist">{o.items.map((i) => (
        <div className="oi" key={i.id}><Thumb path={i.image_path} size={64} /><span><b>{itemLabel(i)}</b><small className="mut">{i.qty} ədəd × {money(i.unit_price)}</small>{i.bundle_name && <small className="mut">Dəst: {i.bundle_name}</small>}
          {i.status === "unavailable" && <small className="err">Mağaza ləğv etdi: {i.cancel_reason}</small>}{i.outcome === "returned" && <small className="mut">Qapıda qaytardın, ödənilmir</small>}</span>
          <b className={i.status === "unavailable" || i.outcome === "returned" ? "nw off" : "nw"}>{money(i.unit_price * i.qty)}</b></div>))}</div>
      <div className="ln"><span>Çatdırılma</span><span>{money(o.delivery_fee)}</span></div>
      <div className="ln big"><span>Cəmi, {PAYMENT[o.payment]}</span><span className="nw">{money(o.total)}</span></div>
      <p className="mut iline"><MapPin />{o.address}</p>
      {live && <ActionForm className="inl" ghost danger icon={<CircleX />} action={cancelMyOrder.bind(null, o.id, phone)} submit="Sifarişi ləğv et"
        confirm={{ title: `${o.number} ləğv edilsin?`, text: o.status === "on_the_way" ? "Kuryer artıq yoldadır. Ləğv etsən, malı mağazaya geri aparacaq. Səbəbi seç:" : "Səbəbi seç, mağaza və kuryer xəbərdar olacaq:", yes: "Ləğv et", danger: true, reasons: REASONS.customer }} />}
    </details>
  );
}
