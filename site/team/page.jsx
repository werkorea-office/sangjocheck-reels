"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

const ink = "#121934", sub = "#5B6275", line = "#E3E6EE";
const won = (n) => (Number(n) || 0).toLocaleString("ko-KR") + "원";
const card = { background: "#fff", border: `1.5px solid ${line}`, borderRadius: 16, padding: 14, marginBottom: 12 };
const btn = (bg, c) => ({ padding: "12px 14px", borderRadius: 12, border: 0, background: bg, color: c, fontWeight: 800, fontSize: 15 });
const inp = { width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 10, border: "1.5px solid #D9DEEA", fontSize: 15, fontFamily: "inherit" };
const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };

// 팀으로 함께 내는 부의금 — 단톡방에 링크를 공유하면 각자 '참여'만 누르고, 인원·1인당 금액이 자동 계산된다
export default function TeamPool() {
  const { token } = useParams();
  const [d, setD] = useState(null), [err, setErr] = useState(""), [name, setName] = useState(""), [mine, setMine] = useState(null), [admin, setAdmin] = useState(null), [edit, setEdit] = useState(null), [msg, setMsg] = useState("");
  const load = () => fetch("/api/team-pool?token=" + token).then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setD(j)));
  useEffect(() => { setMine(ls("tp:" + token)); setAdmin(ls("tpa:" + token)); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [token]);
  const post = (body) => fetch("/api/team-pool", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }) }).then((r) => r.json());
  if (err) return <p style={{ textAlign: "center", margin: 40 }}>{err}</p>;
  if (!d) return <p style={{ textAlign: "center", margin: 40 }}>불러오는 중…</p>;
  const n = d.members.length;
  const total = d.per ? d.per * n : d.target || 0;
  const each = d.per || (d.target && n ? Math.ceil(d.target / n / 1000) * 1000 : 0);
  const join = async () => {
    const j = await post({ action: "join", name });
    if (j.error) return setMsg(j.error);
    const m = { id: j.id, key: j.key, name }; ls("tp:" + token, m); setMine(m); setName(""); setMsg("참여했습니다."); load();
  };
  const leave = async (id, key) => { await post({ action: "leave", id, key, admin }); if (mine?.id === id) { ls("tp:" + token, null); setMine(null); } load(); };
  const share = async () => {
    const t = `${d.title} — 부의금 같이 내요. 링크 열고 '참여'만 눌러 주세요.${each ? ` (1인 ${won(each)})` : ""}`;
    try { if (navigator.share) await navigator.share({ title: d.title, text: t, url: location.href }); else { await navigator.clipboard.writeText(t + "\n" + location.href); setMsg("링크를 복사했습니다. 단톡방에 붙여 넣으세요."); } } catch {}
  };
  const copyList = async () => { const t = `${d.title}\n참여 ${n}명${each ? ` · 1인 ${won(each)}` : ""} · 합계 ${won(total)}\n${d.members.map((m, i) => `${i + 1}. ${m.name}`).join("\n")}`; try { await navigator.clipboard.writeText(t); setMsg("명단을 복사했습니다."); } catch {} };
  const save = async () => { const j = await post({ action: "edit", admin, ...edit }); if (j.error) return setMsg(j.error); setEdit(null); load(); };
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "20px 16px 60px", color: ink, wordBreak: "keep-all" }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, color: "#8A5A12" }}>👥 부의금 함께 내기</div>
      <h1 style={{ fontSize: 23, margin: "4px 0 12px" }}>{d.title}</h1>
      <div style={{ ...card, background: "#FFF8E8", border: "2px solid #E3B95A", display: "flex", justifyContent: "space-around", textAlign: "center" }}>
        <div><div style={{ fontSize: 13, color: sub }}>참여</div><b style={{ fontSize: 22 }}>{n}명</b></div>
        <div><div style={{ fontSize: 13, color: sub }}>1인당</div><b style={{ fontSize: 22 }}>{each ? won(each) : "-"}</b></div>
        <div><div style={{ fontSize: 13, color: sub }}>합계</div><b style={{ fontSize: 22 }}>{total ? won(total) : "-"}</b></div>
      </div>
      {d.holder && <p style={{ fontSize: 14, margin: "0 0 12px" }}>모아서 전할 분: <b>{d.holder}</b></p>}
      {!mine ? (
        <div style={card}>
          <b>참여하기</b>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input style={inp} value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="이름 (예: 김철수)" />
            <button onClick={join} style={{ ...btn(ink, "#fff"), flex: "0 0 auto" }}>참여</button>
          </div>
        </div>
      ) : (
        <div style={{ ...card, background: "#E8F6EE", border: "1.5px solid #1E7B4D" }}>✅ <b>{mine.name}</b> 님은 참여했습니다. <button onClick={() => leave(mine.id, mine.key)} style={{ border: 0, background: "none", color: sub, textDecoration: "underline" }}>참여 취소</button></div>
      )}
      <button onClick={share} style={{ ...btn("#FEE500", "#191919"), width: "100%", marginBottom: 12 }}>단톡방에 링크 보내기</button>
      {msg && <p style={{ textAlign: "center", fontSize: 14 }}>{msg}</p>}
      <div style={card}>
        <b>참여한 사람 ({n})</b> <button onClick={copyList} style={{ float: "right", border: 0, background: "none", color: ink, textDecoration: "underline", fontWeight: 700 }}>명단 복사</button>
        {!n && <p style={{ color: sub, fontSize: 14 }}>아직 참여한 사람이 없습니다.</p>}
        {d.members.map((m, i) => (
          <div key={m.id} style={{ padding: "8px 0", borderTop: i ? `1px solid ${line}` : 0, fontSize: 15 }}>
            {i + 1}. {m.name}
            {admin && <button onClick={() => leave(m.id)} style={{ float: "right", border: 0, background: "none", color: "#B03A2E" }}>빼기</button>}
          </div>
        ))}
      </div>
      {admin && (
        <div style={card}>
          <b>만든 사람 설정</b>
          {!edit ? <button onClick={() => setEdit({ title: d.title, per: d.per || "", target: d.target || "", holder: d.holder || "" })} style={{ float: "right", border: 0, background: "none", color: ink, textDecoration: "underline" }}>바꾸기</button> : (
            <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
              <input style={inp} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="제목" />
              <input style={inp} inputMode="numeric" value={edit.per} onChange={(e) => setEdit({ ...edit, per: e.target.value, target: "" })} placeholder="1인당 금액 (예: 30000)" />
              <input style={inp} inputMode="numeric" value={edit.target} onChange={(e) => setEdit({ ...edit, target: e.target.value, per: "" })} placeholder="또는 총액 (예: 300000) — 인원수로 나눔" />
              <input style={inp} value={edit.holder} onChange={(e) => setEdit({ ...edit, holder: e.target.value })} placeholder="모아서 전할 분 (선택)" />
              <button onClick={save} style={btn(ink, "#fff")}>저장</button>
            </div>
          )}
        </div>
      )}
      <p style={{ fontSize: 12.5, color: sub, textAlign: "center", lineHeight: 1.6 }}>상조체크는 돈을 받거나 보내지 않고 인원과 금액만 계산합니다.<br />이름 외 개인정보는 받지 않습니다.</p>
      <a href="/bugo-decode" style={{ display: "block", textAlign: "center", fontSize: 14, color: ink, fontWeight: 700 }}>위로 문구·조문 예절은 부고 해석기에서 →</a>
    </div>
  );
}
