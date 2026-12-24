import "server-only";
/** Saytın əsas ünvanı. Vercel-də domen qoşulanda özü domenə keçir. */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://sedmark.vercel.app");
export const AREA = "Bakı, Xırdalan, Masazır və Sumqayıt";
