"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <section className="wrap page narrow"><h1>Xəta baş verdi</h1><p>Səhifə yüklənmədi.</p><button className="btn" onClick={reset}>Yenidən yoxla</button></section>;
}
