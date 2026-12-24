import { SITE } from "@/lib/site";
/** Google üçün strukturlu məlumat. */
export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />;
export type Crumb = [name: string, href: string];
export const crumbsLd = (list: Crumb[]) => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, href], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + href })) });
