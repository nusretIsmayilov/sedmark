import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
// Şəxsi səhifələr meta "noindex" ilə bağlıdır; Google onu oxuya bilsin deyə burada bağlamırıq.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE}/sitemap.xml` };
}
