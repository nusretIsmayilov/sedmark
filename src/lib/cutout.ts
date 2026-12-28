"use client";
/** Malın arxa fonunu silir və ağ fonda ortaya qoyur. Hər şey satıcının öz telefonunda işləyir, pulsuzdur. */
const N = 320, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let worker: Worker | null = null, seq = 0;
const wait = new Map<number, { ok: (m: Float32Array) => void; no: (e: Error) => void }>();

function infer(input: Float32Array): Promise<Float32Array> {
  if (!worker) {
    worker = new Worker(new URL("./cutout.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => { const w = wait.get(data.id); wait.delete(data.id); if (data.error) w?.no(new Error(data.error)); else w?.ok(data.mask); };
    worker.onerror = () => { wait.forEach((w) => w.no(new Error("worker"))); wait.clear(); worker?.terminate(); worker = null; };
  }
  return new Promise((ok, no) => {
    const id = ++seq, late = setTimeout(() => { wait.delete(id); no(new Error("timeout")); }, 90_000);
    wait.set(id, { ok: (m) => { clearTimeout(late); ok(m); }, no: (e) => { clearTimeout(late); no(e); } });
    worker!.postMessage({ id, input });
  });
}
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const;
}
/** Kvadrat pəncərədə orta qiymət (inteqral cəmlə, ölçüdən asılı olmayaraq sürətli). */
function box(a: Float32Array, w: number, h: number, r: number): Float32Array {
  const s = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += a[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row; }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = (s[y1 * (w + 1) + x1] - s[y0 * (w + 1) + x1] - s[y1 * (w + 1) + x0] + s[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}
/** Kobud maskanın kənarını şəklin öz kənarına oturdur (guided filter). */
function refine(gray: Float32Array, mask: Float32Array, w: number, h: number): Float32Array {
  const r = Math.max(4, Math.round(w / 80)), mul = (a: Float32Array, b: Float32Array) => a.map((v, i) => v * b[i]);
  const mI = box(gray, w, h, r), mP = box(mask, w, h, r), II = box(mul(gray, gray), w, h, r), IP = box(mul(gray, mask), w, h, r);
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) { a[i] = (IP[i] - mI[i] * mP[i]) / (II[i] - mI[i] * mI[i] + 1e-4); b[i] = mP[i] - a[i] * mI[i]; }
  const A = box(a, w, h, r), B = box(b, w, h, r);
  return gray.map((g, i) => Math.min(1, Math.max(0, (A[i] * g + B[i] - 0.15) / 0.7)));
}
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("blob"))), "image/jpeg", 0.9));

/** null: malı fondan etibarlı ayırmaq olmadı (qarışıq və ya eyni rəngli fon). Onda orijinal şəkil qalır. */
export async function cutout(photo: Blob): Promise<Blob | null> {
  const bmp = await createImageBitmap(photo, { imageOrientation: "from-image" });
  const [, g] = canvas(N, N);
  g.drawImage(bmp, 0, 0, N, N);
  const px = g.getImageData(0, 0, N, N).data, input = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) input[c * N * N + i] = (px[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  const m = await infer(input);
  let area = 0, unsure = 0;
  for (const v of m) { if (v > 0.5) area++; if (v > 0.15 && v < 0.85) unsure++; }
  if (area < 0.06 * N * N || area > 0.92 * N * N || unsure / area > 0.28) return null;

  // Maska: 640 px-də dəqiqləşir, sonra tam ölçüyə böyüdülür
  const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const [mc, mg] = canvas(N, N), mi = mg.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { mi.data[i * 4] = Math.round(Math.min(1, Math.max(0, m[i])) * 255); mi.data[i * 4 + 3] = 255; }
  mg.putImageData(mi, 0, 0);
  const [sc, sg] = canvas(w, h);
  sg.imageSmoothingQuality = "high";
  sg.drawImage(bmp, 0, 0, w, h);
  const rgb = sg.getImageData(0, 0, w, h), gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = (0.299 * rgb.data[i * 4] + 0.587 * rgb.data[i * 4 + 1] + 0.114 * rgb.data[i * 4 + 2]) / 255;
  sg.drawImage(mc, 0, 0, w, h);
  const rough = sg.getImageData(0, 0, w, h), mask = new Float32Array(w * h);
  for (let i = 0; i < mask.length; i++) mask[i] = rough.data[i * 4] / 255;
  const alpha = refine(gray, mask, w, h);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = alpha[y * w + x];
    rough.data[(y * w + x) * 4 + 3] = Math.round(v * 255);
    if (v > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  sg.putImageData(rough, 0, 0);

  // Yalnız mal: şəffaf fonda tam ölçü
  const f = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * f), H = Math.round(bmp.height * f);
  const [cut, cg] = canvas(W, H);
  cg.imageSmoothingQuality = "high";
  cg.drawImage(sc, 0, 0, W, H);
  cg.globalCompositeOperation = "source-in";
  cg.drawImage(bmp, 0, 0, W, H);

  // 4:5 ağ kart (saytdakı kart ölçüsü). Şəkildə kəsilmiş tərəf kənara yapışır ki, mal havada qalmasın.
  const OW = 1200, OH = 1500, PAD = 0.07, edge = 2;
  const cutL = x0 <= edge, cutR = x1 >= w - 1 - edge, cutT = y0 <= edge, cutB = y1 >= h - 1 - edge;
  const pl = cutL ? 0 : PAD * OW, pr = cutR ? 0 : PAD * OW, pt = cutT ? 0 : PAD * OW, pb = cutB ? 0 : PAD * OW;
  const s = W / w, bx = x0 * s, by = y0 * s, bw = (x1 - x0 + 1) * s, bh = (y1 - y0 + 1) * s;
  const z = Math.min((OW - pl - pr) / bw, (OH - pt - pb) / bh);
  const dx = cutL && !cutR ? 0 : cutR && !cutL ? OW - bw * z : pl + (OW - pl - pr - bw * z) / 2, dy = cutB && !cutT ? OH - bh * z : cutT && !cutB ? 0 : pt + (OH - pt - pb - bh * z) / 2;
  const [out, og] = canvas(OW, OH);
  og.fillStyle = "#fff"; og.fillRect(0, 0, OW, OH);
  og.imageSmoothingQuality = "high";
  og.shadowColor = "rgba(30,28,20,.22)"; og.shadowBlur = 34; og.shadowOffsetY = 12;
  og.drawImage(cut, bx, by, bw, bh, dx, dy, bw * z, bh * z);
  return toBlob(out);
}
