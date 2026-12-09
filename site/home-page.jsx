import Link from "next/link";

export const metadata = { alternates: { canonical: "/" } };

// 첫 화면(2026.12.09 개편): ① 조문객 ② 가족의 시간 5단계 ③ 반려동물 ④ 업체
const ink = "#121934", sub = "#5B6275", line = "#E3E6EE";
const STEPS = [
  { t: "미리 준비하고 싶어요", s: "내 상조 안전 확인 · 장례비 비교 · 엔딩노트", h: "/check", c: "#F4F7F2" },
  { t: "가족이 위독해요", s: "장례식장 미리 보기 · 우리 집 상조 · 할 일", h: "/urgent-guide", c: "#F1F4F8" },
  { t: "장례를 치르고 있어요", s: "지금 할 일 순서 · 무료 부고장 · 비용", h: "/during", c: "#EEF1F7" },
  { t: "장례를 마쳤어요", s: "사망신고 · 안심상속 · 상속 기한 D-day", h: "/after", c: "#EBEEF6" },
  { t: "기억하는 날", s: "49재 · 기일(음력→양력) · 명절 차례", h: "/memorial-dates", c: "#E8EBF5" },
];
const BIZ = [["장례식장", "/partners"], ["상조·후불", "/partners"], ["장례지도사", "/partners"], ["반려동물 장례", "/partners"]];
const card = { display: "block", textDecoration: "none", color: ink, border: `1.5px solid ${line}`, borderRadius: 16, background: "#fff" };

export default function HomePage() {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", wordBreak: "keep-all", position: "relative" }}>
      <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: -1, background: "linear-gradient(rgba(246,247,250,.55), rgba(246,247,250,.82)), url(https://cdn.jsdelivr.net/gh/werkorea-office/sangjocheck-reels@main/site/bg.webp) center/cover no-repeat" }} />
      <h1 style={{ margin: "2px 0 12px", fontSize: 21, fontWeight: 900, color: ink }}>어떤 일로 오셨나요?</h1>

      <Link href="/condolence-message" style={{ ...card, padding: "16px 18px", background: "#FFF8EC", borderColor: "#F1D9A6" }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>💌 부고를 받았어요 <span style={{ float: "right", color: "#B08A3E" }}>›</span></div>
        <div style={{ fontSize: 14, color: sub, marginTop: 4 }}>위로 문구 바로 복사 · 부의금 · 조문 예절</div>
      </Link>
      <div style={{ display: "flex", gap: 8, margin: "8px 0 22px", fontSize: 13.5 }}>
        <Link href="/condolence" style={{ ...card, flex: 1, padding: "9px 6px", textAlign: "center", fontWeight: 700 }}>부의금·조문</Link>
        <Link href="/sang" style={{ ...card, flex: 1, padding: "9px 6px", textAlign: "center", fontWeight: 700 }}>OO상 뜻</Link>
        <Link href="/bugo" style={{ ...card, flex: 1, padding: "9px 6px", textAlign: "center", fontWeight: 700 }}>부고장 만들기</Link>
      </div>

      <h2 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 900, color: ink }}>가족의 시간</h2>
      <div style={{ position: "relative", paddingLeft: 22 }}>
        <div style={{ position: "absolute", left: 7, top: 14, bottom: 14, width: 2, background: "#CDD3E0" }} />
        {STEPS.map((x, i) => (
          <Link key={x.h} href={x.h} style={{ ...card, background: x.c, padding: "13px 16px", marginBottom: 8, position: "relative" }}>
            <span style={{ position: "absolute", left: -21, top: 17, width: 14, height: 14, borderRadius: 7, background: "#fff", border: "3px solid #8A93AB" }} />
            <div style={{ fontSize: 16.5, fontWeight: 800 }}><span style={{ color: "#8A93AB", fontSize: 13, marginRight: 6 }}>{i + 1}</span>{x.t}<span style={{ float: "right", color: "#8A93AB" }}>›</span></div>
            <div style={{ fontSize: 13.5, color: sub, marginTop: 3 }}>{x.s}</div>
          </Link>
        ))}
      </div>

      <Link href="/pet" style={{ ...card, padding: "14px 16px", margin: "14px 0 24px" }}>
        <div style={{ fontSize: 16.5, fontWeight: 800 }}>🐾 반려동물과의 이별 <span style={{ float: "right", color: "#8A93AB" }}>›</span></div>
        <div style={{ fontSize: 13.5, color: sub, marginTop: 3 }}>이별 준비 · 등록 장례업체 · 동물등록 말소(30일)</div>
      </Link>

      <h2 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 800, color: "#6B7280" }}>업체·전문가이신가요?</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {BIZ.map(([t, h]) => <Link key={t} href={h} style={{ ...card, padding: "11px 8px", textAlign: "center", fontSize: 14, fontWeight: 700, background: "#F7F8FB" }}>{t}</Link>)}
      </div>

      <p style={{ textAlign: "center", margin: "22px 0 36px", fontSize: 13 }}>
        <Link href="/member" style={{ color: "#6B7280" }}>상조회사 안전등급·폐업 현황</Link> · <Link href="/region" style={{ color: "#6B7280" }}>전국 장례식장</Link> · <Link href="/blog" style={{ color: "#6B7280" }}>상조 리포트</Link>
      </p>
    </div>
  );
}
