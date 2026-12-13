import BugoCheck from "@/components/BugoCheck";

export const metadata = {
  title: "부고 문자 링크 안전 확인 — 누르기 전에 3초 검사 | 상조체크",
  description: "받은 부고 문자를 붙여 넣으면 링크가 안전한지 바로 알려 드립니다. 앱 설치·본인인증 요구, 주소를 숨기는 짧은 링크 등 스미싱 신호를 검사합니다. 무료, 문자는 저장하지 않습니다.",
  alternates: { canonical: "/bugo-check" },
};

export default function BugoCheckPage() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "28px 16px 60px", wordBreak: "keep-all", color: "#121934" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", color: "#B42318" }}>스미싱 주의 · 무료</p>
      <h1 style={{ margin: "8px 0 6px", fontSize: 26, lineHeight: 1.35 }}>이 부고 문자, 눌러도 될까?</h1>
      <p style={{ margin: "0 0 14px", fontSize: 15, color: "#5B6275" }}>지인 이름으로 온 부고 문자 속 링크가 사기일 수 있습니다. 누르기 전에 문자를 붙여 넣고 3초만 확인하세요.</p>
      <BugoCheck />
      <p style={{ fontSize: 14, color: "#5B6275" }}>더 알아보기: <a href="/blog/bugo-smishing-scam" style={{ color: "#121934", fontWeight: 700 }}>부고 문자 스미싱 — 링크 눌렀다면 바로 할 일 4가지 →</a></p>
    </main>
  );
}
