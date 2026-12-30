/** Tanınan rənglər: satıcı adı yazanda çalar özü seçilir, müştəri isə bunlarla filtrləyir. */
export const HEX: Record<string, string> = { "qara": "#1d1d1d", "ağ": "#f4f4f0", "boz": "#8a8a8a", "göy": "#1f3a68", "mavi": "#4b6f9c", "bej": "#d9c7a5", "krem": "#e8dcc4", "qəhvəyi": "#6b4a33", "yaşıl": "#4c6b4f", "zeytun": "#7d8058", "bordo": "#6e1f2b", "qırmızı": "#c0272d", "sarı": "#e3b81c" };
export const COLORS = Object.keys(HEX);
export const colorLabel = (c: string) => c[0].toLocaleUpperCase("az") + c.slice(1);
