import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import { OG_IMAGE, sheetSummary } from "@/lib/server/sheetView";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "누가해 신청표";

const BG: Record<string, URL> = {
  kitchen: new URL("../../../assets/og/kitchen.jpg", import.meta.url),
  phone: new URL("../../../assets/og/phone.jpg", import.meta.url),
  board: new URL("../../../assets/og/board.jpg", import.meta.url),
  kimjang: new URL("../../../assets/og/kimjang.jpg", import.meta.url),
};
const FONT_BOLD = new URL("../../../assets/Pretendard-ExtraBold.otf", import.meta.url);
const FONT_SEMI = new URL("../../../assets/Pretendard-SemiBold.otf", import.meta.url);

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const sum = await sheetSummary((await params).slug);
  const bgName = OG_IMAGE[sum?.genre ?? "free"] ?? "board";
  const [bg, bold, semi] = await Promise.all([readFile(BG[bgName] ?? BG.board), readFile(FONT_BOLD), readFile(FONT_SEMI)]);
  const title = sum?.title ?? "신청표";
  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", position: "relative", fontFamily: "P" }}>
        <img src={`data:image/jpeg;base64,${bg.toString("base64")}`} width={1200} height={630} style={{ position: "absolute", inset: 0 }} alt="" />
        <div style={{ position: "absolute", inset: 0, display: "flex", background: "linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.9) 45%, rgba(255,255,255,0) 62%)" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", width: 700, height: 630 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ display: "flex", width: 64, height: 64, borderRadius: 14, background: "linear-gradient(135deg,#fcd34d,#f59e0b)", alignItems: "center", justifyContent: "center", fontSize: 40, fontWeight: 800, color: "#1e2a55" }}>?</div>
            <div style={{ fontSize: 34, fontWeight: 800, color: "#1e2a55" }}>누가해</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: title.length > 14 ? 58 : 70, fontWeight: 800, color: "#1e2a55", lineHeight: 1.15 }}>{title}</div>
            <div style={{ fontSize: 32, fontWeight: 600, color: "#4a5578" }}>
              {sum?.creatorName ? `${sum.creatorName}님이 만든 신청표` : "이름만 쓰면 되는 신청표"}
            </div>
          </div>
          <div style={{ display: "flex", alignSelf: "flex-start", background: "#ffe36e", borderRadius: 12, padding: "12px 22px", fontSize: 32, fontWeight: 800, color: "#1e2a55" }}>
            {sum?.status ?? "빈칸에 이름을 적어 주세요"}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "P", data: bold, weight: 800 }, { name: "P", data: semi, weight: 600 }] },
  );
}
