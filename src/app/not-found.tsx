import Link from "next/link";
export default function NotFound() {
  return <section className="wrap page narrow"><h1>Tapılmadı</h1><p>Bu səhifə və ya məhsul yoxdur.</p><Link className="btn" href="/">Mağazaya qayıt</Link></section>;
}
