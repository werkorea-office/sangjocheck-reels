import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "누가해 — 빈칸에 이름만 쓰면 끝나는 당번표",
  description: "카톡에 쓰던 한 줄을 붙여 넣으면 참석·정하기·맡기 링크가 됩니다. 설치도 가입도 없어요.",
  metadataBase: new URL("https://sangjocheck.co.kr"),
  openGraph: { siteName: "누가해", images: [{ url: "/nugahae/og/board.jpg", width: 1200, height: 630 }], locale: "ko_KR", type: "website" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F59E0B",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
