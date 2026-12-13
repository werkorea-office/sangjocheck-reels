"use client";
import { useState } from "react";
import { SANG } from "@/data/sangTerms";
import { RELATIONSHIPS } from "@/components/CondolenceCalculatorClient";
import { inspect } from "@/components/BugoCheck";

// 부고 해석기 — 받은 부고 문자 하나로 안전·누구 상·빈소·발인·예절·부의금·위로 문구를 한 번에. 문자는 저장하지 않는다
const ink = "#121934", sub = "#5B6275", line = "#E3E6EE";
const LV = { safe: ["#1E7B4D", "안전 — 확인된 상조체크 부고장"], warn: ["#9A6700", "주의 — 보낸 사람에게 먼저 확인"], bad: ["#B42318", "위험 — 링크를 누르지 마세요"], none: ["#1E7B4D", "링크 없음 — 링크 위험은 없어요"] };
const REL = [["colleague", "직장·지인"], ["friend", "친한 친구"], ["boss-client", "상사·거래처"], ["relative-distant", "친척"]];
const won = (n) => `${(n / 10000).toLocaleString()}만 원`;

function findSang(t) {
  let hit = null;
  for (const s of SANG) for (const w of [s.term, s.alias].filter(Boolean)) {
    const i = t.indexOf(w);
    if (i >= 0 && (!hit || i < hit.i || (i === hit.i && w.length > hit.w.length))) hit = { i, w, s };
  }
  return hit && hit.s;
}
function findReligion(t) {
  if (/성당|천주교|세례명|신부님|미사/.test(t)) return ["천주교", "분향 대신 헌화하고 묵념(또는 성호)해요. 상주와는 목례로 인사해요.", "고인의 영원한 안식을 빕니다."];
  if (/교회|목사|장로|권사|집사|기독교|하나님|천국/.test(t)) return ["기독교", "분향 대신 헌화하고 묵념(기도)해요. 절은 하지 않아도 돼요.", "하나님의 위로가 유가족과 함께하시길 기도합니다."];
  if (/불교|사찰|스님|극락|합장/.test(t)) return ["불교", "분향 후 두 번 절하고, 상주와 맞절 한 번 해요.", "고인의 극락왕생을 기원합니다."];
  return ["일반", "분향(또는 헌화) 후 두 번 절하고, 상주와 맞절 한 번 해요. 종교가 다르면 묵념도 괜찮아요.", "삼가 고인의 명복을 빕니다."];
}
function findBalin(t, now) {
  const m = t.match(/발\s*인[^0-9]{0,12}([^\n]{0,40})/);
  if (!m) return null;
  const s = m[1];
  let y = now.getFullYear(), mo, d;
  let r = s.match(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (r) [, y, mo, d] = r.map(Number);
  else if ((r = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/)) || (r = s.match(/(\d{1,2})\s*[./]\s*(\d{1,2})/))) { mo = +r[1]; d = +r[2]; }
  else if ((r = s.match(/(\d{1,2})\s*일/))) { mo = now.getMonth() + 1; d = +r[1]; if (d < now.getDate() - 7) mo += 1; }
  else return null;
  const tm = s.match(/(오전|오후|새벽|아침)?\s*(\d{1,2})\s*(?:시|:)\s*(\d{2})?/);
  if (!tm) return null;
  let h = +tm[2]; const mi = +(tm[3] || 0);
  if (tm[1] === "오후" && h < 12) h += 12;
  const dt = new Date(y, mo - 1, d, h, mi);
  if (!r[0].match(/\d{4}/) && dt < new Date(now.getTime() - 60 * 864e5)) dt.setFullYear(y + 1);
  if (isNaN(dt) || mo > 12 || d > 31 || h > 23) return null;
  return dt;
}
function ics(dt, title, place) {
  const f = (x) => x.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const s = new Date(dt.getTime() - 2 * 3600e3);
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", `DTSTART:${f(s)}`, `DTEND:${f(dt)}`, `SUMMARY:${title}`, `LOCATION:${place || ""}`, "DESCRIPTION:발인 전까지 조문", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" })); a.download = "조문일정.ics"; a.click();
}

export default function BugoDecoder({ compact = false }) {
  const [text, setText] = useState(""), [res, setRes] = useState(null), [rel, setRel] = useState("colleague"), [busy, setBusy] = useState(false), [copied, setCopied] = useState("");
  const run = async () => {
    const t = text.trim(); if (!t) return;
    setBusy(true);
    const safe = await inspect(t);
    const sang = findSang(t);
    const relig = findReligion(t);
    const balin = findBalin(t, new Date());
    const lines = t.split(/\n/).filter((l) => /장례|빈소|의료원|병원|추모|문화원/.test(l)).slice(0, 6);
    let hall = null;
    if (lines.length) hall = (await fetch("/api/bugo-decode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines }) }).then((r) => r.json()).catch(() => ({}))).hall || null;
    setRes({ safe, sang, relig, balin, hall, lines: lines.length, short: t.length < 15 && !/https?:|\./.test(t) });
    setBusy(false);
  };
  const amount = (RELATIONSHIPS.find((r) => r.id === rel) || {}).amount || 50000;
  const call = res?.sang?.call || "고인";
  const msg = rel === "friend"
    ? `${call} 소식 들었어. 얼마나 마음이 아프니. ${res?.relig[0] === "일반" ? "삼가 명복을 빌게." : res?.relig[2]} 필요한 거 있으면 언제든 연락해.`
    : `갑작스러운 ${call}의 비보에 깊은 위로를 드립니다. ${res?.relig[2] || ""}`;
  const copy = async (t, k) => { try { await navigator.clipboard.writeText(t); setCopied(k); } catch {} };
  const share = async () => { const url = location.origin + "/bugo-decode", t = "부고 받으면 여기에 붙여 넣어 봐. 누구 상인지·얼마·뭐라고 보낼지·링크 안전까지 한 번에 알려줘"; try { if (navigator.share) await navigator.share({ title: "부고 해석기", text: t, url }); else { await navigator.clipboard.writeText(t + "\n" + url); setCopied("share"); } } catch {} };
  const row = { padding: "12px 0", borderTop: `1px solid ${line}`, fontSize: 14.5, lineHeight: 1.6 };
  const k = { display: "block", fontSize: 12.5, fontWeight: 800, color: sub, marginBottom: 2 };
  const chip = (on) => ({ padding: "7px 10px", borderRadius: 10, border: `1.5px solid ${on ? ink : "#D9DEEA"}`, background: on ? ink : "#fff", color: on ? "#fff" : ink, fontWeight: 700, fontSize: 13, margin: "0 6px 6px 0" });
  const btn = (bg, c) => ({ padding: "10px 12px", borderRadius: 10, border: 0, background: bg, color: c, fontWeight: 800, fontSize: 13.5, textDecoration: "none", display: "inline-block", marginRight: 6, marginTop: 6 });
  const L = res && LV[res.safe.lv];
  return (
    <div style={{ background: "#FFF8E8", border: "2px solid #E3B95A", borderRadius: 18, padding: 16, color: ink, wordBreak: "keep-all" }}>
      <div style={{ fontSize: 19, fontWeight: 900 }}>부고를 받으셨나요?</div>
      <div style={{ fontSize: 13.5, color: sub, margin: "2px 0 10px" }}>받은 부고 문자를 붙여 넣거나 ‘시모상’처럼 입력하세요. 누구 상인지·빈소·발인·부의금·위로 문구·링크 안전까지 한 번에 알려 드려요.</div>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} rows={compact ? 3 : 5} placeholder="예) [부고] 김OO 님 시모상 · 빈소 OO장례식장 3호실 · 발인 12월 15일 오전 7시" style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 12, border: "1.5px solid #E3B95A", fontSize: 15, fontFamily: "inherit", background: "#fff" }} />
      <button onClick={run} disabled={busy} style={{ width: "100%", padding: 14, marginTop: 8, borderRadius: 12, border: 0, background: ink, color: "#fff", fontWeight: 900, fontSize: 16 }}>{busy ? "해석 중…" : "3초 만에 해석하기"}</button>
      <div style={{ fontSize: 11.5, color: sub, marginTop: 6 }}>문자는 저장하지 않습니다. 빈소를 찾을 때만 장례식장 이름이 적힌 줄을 확인합니다.</div>
      {res && (
        <div style={{ background: "#fff", borderRadius: 14, padding: "4px 14px 12px", marginTop: 12 }}>
          {!res.short && <div style={{ ...row, borderTop: 0 }}><span style={k}>🛡️ 링크 안전</span><b style={{ color: L[0] }}>{L[1]}</b>{res.safe.lv === "bad" && <div><a href="/bugo-check" style={{ color: L[0] }}>이미 눌렀다면 할 일 보기 →</a></div>}</div>}
          <div style={res.short ? { ...row, borderTop: 0 } : row}><span style={k}>🔍 누구 상인지</span>{res.sang ? <><b>{res.sang.term}</b> — {res.sang.who}가 돌아가신 상이에요. <a href={`/sang/${res.sang.slug}`} style={{ color: ink }}>자세히</a></> : <span style={{ color: sub }}>문자에서 ‘OO상’을 찾지 못했어요. <a href="/sang" style={{ color: ink }}>상 용어 사전에서 찾기 →</a></span>}</div>
          {!res.short && <div style={row}><span style={k}>🏛️ 빈소</span>{res.hall ? <><b>{res.hall.name}</b><div style={{ fontSize: 13, color: sub }}>{res.hall.addr}</div><a href={`/funeral-hall/${res.hall.id}`} style={btn(ink, "#fff")}>주차·시설 정보</a>{res.hall.phone && <a href={`tel:${res.hall.phone}`} style={btn("#F1F3F7", ink)}>전화</a>}<a href={`https://map.naver.com/p/search/${encodeURIComponent(res.hall.name)}`} target="_blank" rel="noopener" style={btn("#F1F3F7", ink)}>길찾기</a></> : <span style={{ color: sub }}>{res.lines ? "장례식장을 정확히 찾지 못했어요. " : "문자에 빈소가 없어요. "}<a href="/region" style={{ color: ink }}>전국 장례식장에서 찾기 →</a></span>}</div>}
          {!res.short && <div style={row}><span style={k}>⏰ 언제까지</span>{res.balin ? <>발인 <b>{res.balin.getMonth() + 1}월 {res.balin.getDate()}일 {res.balin.getHours()}시{res.balin.getMinutes() ? ` ${res.balin.getMinutes()}분` : ""}</b> 전까지 조문할 수 있어요.{res.balin > new Date() && <> (약 {Math.max(1, Math.round((res.balin - new Date()) / 3600e3))}시간 남음)</>}<div><button onClick={() => ics(res.balin, `조문${res.sang ? " · " + res.sang.term : ""}`, res.hall?.name)} style={btn("#F1F3F7", ink)}>캘린더에 저장</button></div></> : <span style={{ color: sub }}>발인 날짜·시간을 찾지 못했어요. 부고에 적힌 발인 전까지 조문하시면 돼요.</span>}</div>}
          <div style={row}><span style={k}>🙏 조문 예절 ({res.relig[0]})</span>{res.relig[1]} <a href="/board/etiquette" style={{ color: ink }}>더 보기</a></div>
          <div style={row}><span style={k}>💰 부의금 — 나와의 관계는?</span><div>{REL.map(([id, l]) => <button key={id} onClick={() => setRel(id)} style={chip(rel === id)}>{l}</button>)}</div>보통 <b style={{ fontSize: 17 }}>{won(amount)}</b>을 많이 해요. <span style={{ fontSize: 12.5, color: sub }}>정해진 기준은 없는 참고 금액이에요.</span> <a href="/blog/condolence-calculator" style={{ color: ink }}>더 자세히</a></div>
          <div style={row}><span style={k}>💬 보낼 위로 문구</span><div style={{ background: "#F6F7FB", borderRadius: 10, padding: 10 }}>{msg}</div><button onClick={() => copy(msg, "msg")} style={btn(ink, "#fff")}>{copied === "msg" ? "복사했어요" : "문구 복사"}</button><a href="/condolence-message" style={btn("#F1F3F7", ink)}>다른 문구</a></div>
          <button onClick={share} style={{ ...btn("#FEE500", "#191919"), width: "100%", marginRight: 0, padding: 12 }}>{copied === "share" ? "링크를 복사했어요" : "같이 부고 받은 사람에게 알려 주기"}</button>
        </div>
      )}
    </div>
  );
}
