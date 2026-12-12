"use client";
import { useEffect, useState } from "react";

// 부고장 방명록 — 가입 없이 이름과 한마디만
export default function BugoGuestbook({ id }) {
  const [rows, setRows] = useState([]), [name, setName] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const load = () => fetch("/api/bugo-guestbook?id=" + encodeURIComponent(id)).then((r) => r.json()).then((j) => setRows(j.rows || [])).catch(() => {});
  useEffect(() => { load(); }, [id]);
  const send = async () => {
    if (!name.trim() || !msg.trim()) return setDone("이름과 한마디를 적어 주세요.");
    setBusy(true);
    const j = await fetch("/api/bugo-guestbook", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, name, msg }) }).then((r) => r.json()).catch(() => ({ error: "잠시 후 다시 남겨 주세요." }));
    setBusy(false);
    if (j.error) return setDone(j.error);
    setMsg(""); setDone("위로의 말씀이 전해졌습니다."); load();
  };
  const inp = { width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 12, border: "1.5px solid #D9DEEA", fontSize: 15, marginBottom: 8, fontFamily: "inherit", background: "#fff", color: "#121934" };
  return (
    <section style={{ margin: "24px 0", padding: 16, borderRadius: 16, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.12)", wordBreak: "keep-all" }}>
      <h2 style={{ fontSize: 18, margin: "0 0 4px", color: "#ECBD55" }}>위로의 한마디</h2>
      <p style={{ fontSize: 13, opacity: 0.75, margin: "0 0 12px" }}>이름과 한마디만 받습니다. 계좌·비밀번호·앱 설치를 요구하지 않습니다.</p>
      <input style={inp} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="이름 (예: 김철수 / ○○회사 일동)" />
      <textarea style={{ ...inp, minHeight: 70 }} value={msg} maxLength={200} onChange={(e) => setMsg(e.target.value)} placeholder="삼가 고인의 명복을 빕니다." />
      <button onClick={send} disabled={busy} style={{ width: "100%", padding: 13, borderRadius: 12, border: 0, background: "#ECBD55", color: "#121934", fontWeight: 800, fontSize: 15 }}>{busy ? "남기는 중…" : "위로의 말 남기기"}</button>
      {done && <p style={{ fontSize: 13.5, margin: "8px 0 0", textAlign: "center" }}>{done}</p>}
      <div style={{ marginTop: 14 }}>
        {rows.map((r) => (
          <div key={r.id} style={{ background: "rgba(255,255,255,.08)", borderRadius: 12, padding: "10px 12px", marginBottom: 8 }}>
            <b style={{ fontSize: 14 }}>{r.name}</b>
            <p style={{ margin: "4px 0 0", fontSize: 14.5, lineHeight: 1.55 }}>{r.msg}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
