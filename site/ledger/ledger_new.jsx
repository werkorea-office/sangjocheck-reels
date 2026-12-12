"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const ink = "#121934";
// 조의금 장부 시작 — 이미 만든 장부가 있으면 이어서, 없으면 새로 만든다
export default function LedgerNew() {
  const r = useRouter();
  const [prev, setPrev] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { try { setPrev(localStorage.getItem("ledger") || ""); } catch {} }, []);
  const make = async () => {
    setBusy(true);
    const j = await fetch("/api/ledger", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then((x) => x.json());
    if (j.token) r.push("/ledger/" + j.token); else { alert(j.error || "잠시 후 다시 해 주세요."); setBusy(false); }
  };
  const btn = { display: "block", width: "100%", padding: 15, borderRadius: 14, border: 0, background: ink, color: "#fff", fontWeight: 800, fontSize: 16, marginBottom: 10 };
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", color: ink, wordBreak: "keep-all" }}>
      <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>조의금 장부</h1>
      <p style={{ color: "#5B6275", fontSize: 15, margin: "0 0 18px" }}>상주만 보는 장부입니다. 종이 장부를 사진으로 찍으면 이름·관계·금액을 읽어 정리하고, 엑셀로 내려받고, 감사 문자까지 한 번에 만듭니다.</p>
      <ul style={{ fontSize: 14.5, lineHeight: 1.8, paddingLeft: 18, margin: "0 0 20px" }}>
        <li>가입 없이 <b>관리 링크</b>로만 열립니다. 링크는 상주만 보관하세요.</li>
        <li>상조체크는 조의금을 받거나 보내지 않고 <b>기록만</b> 합니다.</li>
        <li>사진은 읽은 뒤 바로 버리며 저장하지 않습니다.</li>
        <li>무료입니다.</li>
      </ul>
      {prev && <button style={{ ...btn, background: "#fff", color: ink, border: `1.5px solid ${ink}` }} onClick={() => r.push("/ledger/" + prev)}>쓰던 장부 이어서 열기</button>}
      <button style={btn} disabled={busy} onClick={make}>{busy ? "만드는 중…" : "새 장부 만들기"}</button>
    </div>
  );
}
