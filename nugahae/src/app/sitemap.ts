import type { MetadataRoute } from "next";
import { YANGSIK } from "@/content/yangsik";

const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sangjocheck.co.kr/nugahae";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${base}/`, priority: 1 },
    { url: `${base}/new`, priority: 0.8 },
    { url: `${base}/guide`, priority: 0.9 },
    { url: `${base}/yangsik`, priority: 0.8 },
    ...YANGSIK.map((y) => ({ url: `${base}/yangsik/${y.key}`, priority: 0.7 })),
  ];
}
