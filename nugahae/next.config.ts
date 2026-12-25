import type { NextConfig } from "next";

// 시험할 때만 두 값을 바꾼다
const hanjum = [{ type: "host" as const, value: process.env.HANJUM_HOST ?? "hanjum.kr" }];
const origin = process.env.HANJUM_ORIGIN ?? "https://nugahae.vercel.app";

const nextConfig: NextConfig = {
  /* config options here */
  basePath: "/nugahae",
  // 엄마또? 시험판(정적 파일, public/eommatto)
  async rewrites() {
    return {
      // 한점 전용 주소(hanjum.kr): 그림·글꼴 파일은 public/dongnehwaga에서, 나머지는 src/app/hanjum에서
      beforeFiles: [
        { source: "/:file((?!img/).+\\.(?:svg|jpg|png|woff2))", has: hanjum, basePath: false as const, destination: `${origin}/nugahae/dongnehwaga/:file` },
        // 첫 화면은 따로 적는다(끝에 /가 붙으면 Vercel이 주소를 바꿔 되돌려보낸다)
        { source: "/", has: hanjum, basePath: false as const, destination: `${origin}/nugahae/hanjum` },
        { source: "/:path+", has: hanjum, basePath: false as const, destination: `${origin}/nugahae/hanjum/:path+` },
      ],
      afterFiles: [{ source: "/eommatto", destination: "/eommatto/index.html" }],
      fallback: [],
    };
  },
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host" as const, value: "www.hanjum.kr" }], basePath: false as const, permanent: true, destination: "https://hanjum.kr/:path*" }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
