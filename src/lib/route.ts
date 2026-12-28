/** Çatdırılma ünvanlarını ən qısa yol üzrə düzür. Məsafə düz xətlə hesablanır (yol tıxacı nəzərə alınmır). */
export type Point = { lat: number; lng: number };
/** Sədərək Ticarət Mərkəzi: kuryer adətən buradan çıxır. */
export const SEDEREK: Point = { lat: 40.332085, lng: 49.778419 };

export function km(a: Point, b: Point) {
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lng - a.lng) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const length = (start: Point, list: Point[]) => list.reduce((s, p, i) => s + km(i ? list[i - 1] : start, p), 0);

export function sortRoute<T extends Point>(start: Point, stops: T[]): T[] {
  // Ən yaxından başlayan ilk plan
  const left = [...stops];
  let best: T[] = [], at: Point = start;
  while (left.length) { left.sort((a, b) => km(at, a) - km(at, b)); at = left[0]; best.push(left.shift()!); }
  // Hər hissəni tərsinə çevirib və ya başqa yerə qoyub yoxlayır, qısalma qalmayana qədər
  for (let better = true; better; ) {
    better = false;
    for (let i = 0; i < best.length; i++) for (let j = i; j < best.length; j++) for (let k = -1; k < best.length; k++) {
      const part = best.slice(i, j + 1), rest = [...best.slice(0, i), ...best.slice(j + 1)];
      if (k > rest.length) continue;
      for (const seg of [part, [...part].reverse()]) {
        const to = k < 0 ? i : k, next = [...rest.slice(0, to), ...seg, ...rest.slice(to)];
        if (length(start, next) < length(start, best) - 1e-6) { best = next; better = true; }
      }
    }
  }
  return best;
}
/** Google Maps bir linkdə ən çox 9 aralıq dayanacaq açır. */
export function routeLink(stops: Point[]) {
  const p = stops.slice(0, 10).map((x) => `${x.lat},${x.lng}`), end = p.pop();
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${end}${p.length ? `&waypoints=${encodeURIComponent(p.join("|"))}` : ""}`;
}
