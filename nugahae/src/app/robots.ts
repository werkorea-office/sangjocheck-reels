import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sangjocheck.co.kr/nugahae";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/s/", "/m/", "/g/", "/my", "/ops", "/api/"] }, sitemap: `${base}/sitemap.xml` };
}
