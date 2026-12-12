"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

const ink = "#121934", sub = "#5B6275", line = "#E3E6EE";
const card = { border: `1.5px solid ${line}`, borderRadius: 16, padding: 14, background: "#fff", marginBottom: 12 };
const btn = (on = true) => ({ padding: "10px 14px", borderRadius: 12, border: `1.5px solid ${ink}`, background: on ? ink : "#fff", color: on ? "#fff" : ink, fontWeight: 800, fontSize: 14, marginRight: 6, marginBottom: 6 });
const cell = { width: "100%", boxSizing: "border-box", border: "1px solid #D9DEEA", borderRadius: 8, padding: "7px 6px", fontSize: 14, fontFamily: "inherit" };
const won = (n) => (Number(n) || 0).toLocaleString("ko-KR");
const ko = (a, b) => (a.name || "힣").localeCompare(b.name || "힣", "ko");
const DEF = "{이름}님, 바쁘신 가운데 조문해 주시고 깊은 위로를 보내 주셔서 진심으로 감사드립니다. 덕분에 장례를 잘 마쳤습니다. 베풀어 주신 마음 잊지 않겠습니다.";

// 휴대폰 사진을 1600px JPEG로 줄인다
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

export default function Ledger() {
  const { token } = useParams();
  const [d, setD] = useState(null), [err, setErr] = useState(""), [saved, setSaved] = useState("");
  const [queue, setQueue] = useState([]), [reading, setReading] = useState(0);
  const [tpl, setTpl] = useState(DEF), [sign, setSign] = useState(""), [bugo, setBugo] = useState(""), [tab, setTab] = useState("book");
  const timer = useRef(null);
  const load = () => fetch("/api/ledger?token=" + token).then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setD(j)));
  useEffect(() => { try { localStorage.setItem("ledger", token); } catch {} load(); }, [token]);
  const post = (body) => fetch("/api/ledger", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }) }).then((r) => r.json());
  const setRows = (rows) => {
    setD((o) => ({ ...o, rows })); setSaved("저장 중…");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => post({ rows }).then((j) => setSaved(j.error ? j.error : "저장됨")), 700);
  };
  if (err) return <p style={{ textAlign: "center", margin: 40 }}>{err}</p>;
  if (!d) return <p style={{ textAlign: "center", margin: 40 }}>불러오는 중…</p>;
  const rows = d.rows || [];
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const edit = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: k === "amount" ? Number(String(v).replace(/[^\d]/g, "")) || 0 : v, uncertain: false } : r)));

  const pick = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = "";
    setReading(files.length);
    for (const f of files) {
      const url = URL.createObjectURL(f);
      let item = { id: Math.random(), url, rows: [], error: "" };
      try {
        const j = await fetch("/api/ledger/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, image: await shrink(f) }) }).then((r) => r.json());
        if (j.error) item.error = j.error; else item.rows = j.rows;
      } catch { item.error = "사진을 읽지 못했습니다. 다시 해 주세요."; }
      setQueue((q) => [...q, item]); setReading((n) => n - 1);
      if (item.error && /준비 중|하루|오늘/.test(item.error)) { setReading(0); break; }
    }
  };
  const qEdit = (id, i, k, v) => setQueue((q) => q.map((it) => (it.id !== id ? it : { ...it, rows: it.rows.map((r, j) => (j === i ? { ...r, [k]: k === "amount" ? Number(String(v).replace(/[^\d]/g, "")) || 0 : v, uncertain: false } : r)) })));
  const qDrop = (id) => setQueue((q) => { const it = q.find((x) => x.id === id); if (it) URL.revokeObjectURL(it.url); return q.filter((x) => x.id !== id); });
  const accept = (it) => { setRows([...rows, ...it.rows.filter((r) => r.name || r.amount)]); qDrop(it.id); };

  const download = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const s = [...rows].sort(ko);
    const out = [["번호", "이름", "관계·소속", "금액(원)", "메모"].map(esc).join(",")]
      .concat(s.map((r, i) => [i + 1, r.name, r.relation, r.amount || "", r.memo].map(esc).join(",")))
      .concat([["", "합계", `${s.length}명`, total, ""].map(esc).join(",")]);
    const blob = new Blob(["﻿" + out.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${d.title || "조의금 장부"}.csv`; a.click();
  };
  const msgs = [...rows].filter((r) => r.name).sort(ko).map((r) => ({ name: r.name, text: tpl.replaceAll("{이름}", r.name) + (sign.trim() ? `\n${sign.trim()} 올림` : "") }));
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); setSaved("복사했습니다"); } catch { prompt("복사해 주세요", t); } };
  const shareLink = () => copy(location.href);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", color: ink, wordBreak: "keep-all" }}>
      <input value={d.title || ""} onChange={(e) => { setD({ ...d, title: e.target.value }); post({ title: e.target.value || "조의금 장부" }); }} style={{ fontSize: 22, fontWeight: 800, border: 0, width: "100%", color: ink, background: "transparent", fontFamily: "inherit" }} />
      <p style={{ fontSize: 13, color: sub, margin: "2px 0 12px" }}>상주 전용 장부입니다. 이 페이지 주소(관리 링크)를 아는 사람만 볼 수 있으니 상주끼리만 나누세요. <button onClick={shareLink} style={{ border: 0, background: "none", color: ink, textDecoration: "underline", fontWeight: 700, padding: 0 }}>관리 링크 복사</button></p>

      <div style={{ ...card, display: "flex", justifyContent: "space-around", textAlign: "center", background: "#F6F7FB", border: 0 }}>
        <div><div style={{ fontSize: 13, color: sub }}>인원</div><b style={{ fontSize: 20 }}>{rows.length}명</b></div>
        <div><div style={{ fontSize: 13, color: sub }}>합계</div><b style={{ fontSize: 20 }}>{won(total)}원</b></div>
      </div>

      <div style={{ marginBottom: 12 }}>
        {[["book", "장부"], ["photo", "사진으로 입력"], ["thanks", "감사 문자"], ["guest", "방명록"]].map(([k, t]) => <button key={k} style={btn(tab === k)} onClick={() => setTab(k)}>{t}</button>)}
        <span style={{ fontSize: 12.5, color: sub }}>{saved}</span>
      </div>

      {tab === "book" && (
        <div style={card}>
          <div style={{ marginBottom: 10 }}>
            <button style={btn()} onClick={() => setRows([...rows, { name: "", relation: "", amount: 0, memo: "" }])}>+ 한 줄 추가</button>
            <button style={btn(false)} onClick={() => setRows([...rows].sort(ko))}>가나다순 정렬</button>
            <button style={btn(false)} onClick={download}>엑셀로 내려받기</button>
          </div>
          {!rows.length && <p style={{ color: sub, fontSize: 14 }}>아직 기록이 없습니다. 직접 입력하거나 ‘사진으로 입력’에서 종이 장부를 찍어 올려 주세요.</p>}
          {rows.map((r, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "1.1fr 1.3fr 1fr 28px", gap: 6, marginBottom: 6, background: r.uncertain ? "#FFF6DB" : "transparent", borderRadius: 8 }}>
              <input style={cell} value={r.name} placeholder="이름" onChange={(e) => edit(i, "name", e.target.value)} />
              <input style={cell} value={r.relation} placeholder="관계·소속" onChange={(e) => edit(i, "relation", e.target.value)} />
              <input style={{ ...cell, textAlign: "right" }} inputMode="numeric" value={r.amount ? won(r.amount) : ""} placeholder="금액" onChange={(e) => edit(i, "amount", e.target.value)} />
              <button onClick={() => setRows(rows.filter((_, j) => j !== i))} style={{ border: 0, background: "none", color: "#B03A2E", fontSize: 18 }} aria-label="삭제">×</button>
            </div>
          ))}
          {rows.some((r) => r.uncertain) && <p style={{ fontSize: 12.5, color: "#8A6A00" }}>노란 줄은 글씨가 흐려 확실하지 않은 줄입니다. 종이 장부와 대조해 고치면 표시가 사라집니다.</p>}
        </div>
      )}

      {tab === "photo" && (
        <div>
          <div style={card}>
            <b>종이 장부·방명록 사진으로 입력</b>
            <p style={{ fontSize: 13.5, color: sub, margin: "6px 0 10px" }}>한 면씩 밝은 곳에서 꽉 차게 찍어 여러 장을 한 번에 고르세요. AI가 이름·관계·금액을 읽어 오면, 사진과 나란히 확인·수정한 뒤 ‘장부에 추가’를 눌러야 반영됩니다. 흐린 글씨는 틀릴 수 있으니 꼭 대조해 주세요. 사진은 읽은 뒤 바로 버리며 저장하지 않습니다.</p>
            <label style={{ ...btn(), display: "inline-block" }}>사진 고르기 / 찍기<input type="file" accept="image/*" multiple onChange={pick} style={{ display: "none" }} /></label>
            {reading > 0 && <span style={{ fontSize: 14 }}>남은 사진 {reading}장 읽는 중…</span>}
          </div>
          {queue.map((it) => (
            <div key={it.id} style={{ ...card, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <img src={it.url} alt="장부 사진" style={{ width: 260, maxWidth: "100%", borderRadius: 10, alignSelf: "flex-start" }} />
              <div style={{ flex: 1, minWidth: 260 }}>
                {it.error ? <p style={{ color: "#B03A2E" }}>{it.error}</p> : it.rows.map((r, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: 4, marginBottom: 4, background: r.uncertain ? "#FFF6DB" : "transparent" }}>
                    <input style={cell} value={r.name} onChange={(e) => qEdit(it.id, i, "name", e.target.value)} />
                    <input style={cell} value={r.relation} onChange={(e) => qEdit(it.id, i, "relation", e.target.value)} />
                    <input style={{ ...cell, textAlign: "right" }} value={r.amount ? won(r.amount) : ""} onChange={(e) => qEdit(it.id, i, "amount", e.target.value)} />
                  </div>
                ))}
                <div style={{ marginTop: 8 }}>
                  {!it.error && <button style={btn()} onClick={() => accept(it)}>장부에 추가 ({it.rows.length}줄)</button>}
                  <button style={btn(false)} onClick={() => qDrop(it.id)}>버리기</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "thanks" && (
        <div style={card}>
          <b>감사 문자 만들기</b>
          <p style={{ fontSize: 13.5, color: sub, margin: "6px 0 8px" }}>{"{이름}"} 자리에 장부의 이름이 들어갑니다. 상조체크는 문자를 보내지 않습니다. 복사해서 휴대폰 문자·카톡으로 보내세요.</p>
          <textarea value={tpl} onChange={(e) => setTpl(e.target.value)} style={{ ...cell, minHeight: 90 }} />
          <input value={sign} onChange={(e) => setSign(e.target.value)} placeholder="보내는 사람 (예: 상주 홍길동)" style={{ ...cell, margin: "6px 0 10px" }} />
          <button style={btn()} onClick={() => copy(msgs.map((m) => m.text).join("\n\n"))}>전체 복사 ({msgs.length}명)</button>
          {msgs.map((m, i) => (
            <div key={i} style={{ borderTop: `1px solid ${line}`, padding: "10px 0", display: "flex", gap: 8, alignItems: "flex-start" }}>
              <p style={{ flex: 1, margin: 0, fontSize: 14, whiteSpace: "pre-wrap" }}>{m.text}</p>
              <button style={btn(false)} onClick={() => copy(m.text)}>복사</button>
            </div>
          ))}
        </div>
      )}

      {tab === "guest" && (
        <div style={card}>
          <b>부고장 방명록</b>
          {!d.bugo_id ? (
            <div>
              <p style={{ fontSize: 13.5, color: sub }}>상조체크에서 만든 부고장 링크를 넣으면 조문객이 남긴 위로의 말을 여기서 모아 보고, 원치 않는 글은 숨길 수 있습니다.</p>
              <input value={bugo} onChange={(e) => setBugo(e.target.value)} placeholder="부고장 링크 붙여넣기" style={{ ...cell, marginBottom: 8 }} />
              <button style={btn()} onClick={() => post({ bugo }).then((j) => (j.error ? alert(j.error) : load()))}>연결하기</button>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: 13.5, color: sub }}>{d.guest.length}개의 위로의 말</p>
              {d.guest.map((g) => (
                <div key={g.id} style={{ borderTop: `1px solid ${line}`, padding: "8px 0", opacity: g.hidden ? 0.45 : 1 }}>
                  <b style={{ fontSize: 14 }}>{g.name}</b> <button onClick={() => post({ hide: g.id }).then(load)} style={{ border: 0, background: "none", color: sub, fontSize: 12.5, textDecoration: "underline" }}>{g.hidden ? "다시 보이기" : "숨기기"}</button>
                  <p style={{ margin: "2px 0 0", fontSize: 14 }}>{g.msg}</p>
                </div>
              ))}
              <button style={{ ...btn(false), marginTop: 8 }} onClick={() => { const have = new Set(rows.map((r) => r.name)); const add = d.guest.filter((g) => !g.hidden && !have.has(g.name)).map((g) => ({ name: g.name, relation: "", amount: 0, memo: "방명록" })); setRows([...rows, ...add]); setTab("book"); }}>방명록 이름을 장부에 추가</button>
            </div>
          )}
        </div>
      )}
      <p style={{ fontSize: 12, color: sub, textAlign: "center", margin: "20px 0" }}>상조체크는 조의금을 받거나 보내지 않습니다. 사진 인식은 Anthropic(미국)의 AI로 처리되며 사진은 저장하지 않습니다.</p>
    </div>
  );
}
