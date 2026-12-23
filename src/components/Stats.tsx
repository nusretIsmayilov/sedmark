import Link from "next/link";
import { money } from "@/lib/format";
import type { Period, SalesStats } from "@/lib/types";

const PERIODS: Record<Period, string> = { today: "Bu gün", week: "Bu həftə", month: "Bu ay", year: "Bu il", all: "Bütün dövr" };
const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
const DAYS = ["B", "B.e", "Ç.a", "Ç", "C.a", "C", "Ş"];
export const toPeriod = (p?: string): Period => (p && p in PERIODS ? (p as Period) : "month");
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "0%");

export const PeriodTabs = ({ path, value }: { path: string; value: Period }) => (
  <nav className="tabs" aria-label="Dövr">{Object.entries(PERIODS).map(([k, v]) => <Link key={k} className="chip" aria-current={k === value} href={`${path}?p=${k}`} scroll={false}>{v}</Link>)}</nav>
);
export const Tiles = ({ items }: { items: [value: string | number, label: string][] }) => (
  <div className="kpi">{items.map(([v, l], i) => <div key={l} className={i === 0 ? "lead" : ""}><b className="nw">{v}</b><span>{l}</span></div>)}</div>
);

export function SalesChart({ s, period }: { s: SalesStats; period: Period }) {
  const max = Math.max(...s.series.map((x) => +x.gross));
  // t Bakı vaxtıdır; UTC kimi oxuyuruq ki, server saatı təsir etməsin
  const name = (t: string, long: boolean) => {
    const d = new Date(`${t}:00Z`), m = MONTHS[d.getUTCMonth()];
    if (s.unit === "hour") return `${d.getUTCHours()}:00`;
    if (s.unit === "month") return long ? `${m} ${d.getUTCFullYear()}` : m;
    return long ? `${d.getUTCDate()} ${m}` : period === "week" ? DAYS[d.getUTCDay()] : String(d.getUTCDate());
  };
  const n = s.series.length, every = Math.ceil(n / 8);
  return (
    <section><h2>Satış, {PERIODS[period].toLocaleLowerCase("az")}</h2>
      {max === 0 ? <p className="mut">Bu dövrdə satış yoxdur.</p> : <>
        <div className="bars" role="img" aria-label={`Satış qrafiki, ən yüksək ${money(max)}`}><small className="cmax">Ən yüksək: {money(max)}</small>
          {s.series.map((x, i) => <div key={x.t} tabIndex={+x.gross ? 0 : undefined} className={i < n / 5 ? "l" : i > (n * 4) / 5 ? "r" : ""}><i style={{ height: `${(+x.gross / max) * 100}%` }} /><span>{name(x.t, true)}: {money(x.gross)}, {x.qty} ədəd</span></div>)}</div>
        <div className="axis" aria-hidden="true">{s.series.map((x, i) => <span key={x.t}>{i % every === 0 ? name(x.t, false) : ""}</span>)}</div>
        <details><summary>Cədvəl kimi göstər</summary><table><thead><tr><th>Vaxt</th><th className="n">Ədəd</th><th className="n">Satış</th></tr></thead><tbody>{s.series.filter((x) => +x.gross).map((x) => <tr key={x.t}><td>{name(x.t, true)}</td><td className="n">{x.qty}</td><td className="n">{money(x.gross)}</td></tr>)}</tbody></table></details></>}
    </section>
  );
}
export const PeriodSums = ({ s }: { s: SalesStats }) => (
  <table><tbody>{(Object.keys(PERIODS) as Period[]).map((k) => <tr key={k}><td>{PERIODS[k]}</td><td className="n"><b>{money(s.periods[k])}</b></td></tr>)}</tbody></table>
);
export const ProductTable = ({ s }: { s: SalesStats }) => (
  <section><h2>Nələr satıldı</h2>{!s.products.length ? <p className="mut">Bu dövrdə satış və ya qaytarma yoxdur.</p> :
    <table><thead><tr><th>Məhsul</th><th className="n">Satıldı</th><th className="n">Qaytarıldı</th><th className="n">Məbləğ</th></tr></thead><tbody>{s.products.map((p) => <tr key={p.name}><td>{p.name}</td><td className="n">{p.sold}</td><td className="n">{p.returned}</td><td className="n">{money(p.gross)}</td></tr>)}</tbody></table>}</section>
);
