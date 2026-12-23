/** SMS-siz qeydiyyat: nömrə texniki emailə çevrilir. ".invalid" zonasına heç vaxt məktub getmir. */
export const PHONE_DOMAIN = "phone.sedmark.invalid";

/** 050 555 12 34, +994505551234, 994505551234 → 994505551234 */
export function normalizePhone(input: string): string | null {
  const d = input.replace(/\D/g, "").replace(/^00/, "");
  const local = d.startsWith("994") ? d.slice(3) : d.replace(/^0/, "");
  return /^(10|50|51|55|60|70|77|99)\d{7}$/.test(local) ? `994${local}` : null;
}
export const phoneEmail = (phone: string) => `${phone}@${PHONE_DOMAIN}`;
