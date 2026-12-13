"use client";
import { useState } from "react";

// 부고 문자 링크 안전 확인 — 붙여 넣은 문자는 서버로 보내지 않고 이 화면에서만 검사한다
const SHORT = ["bit.ly", "han.gl", "me2.kr", "url.kr", "vo.la", "t.ly", "tinyurl.com", "is.gd", "goo.gl", "buly.kr", "c11.kr", "asq.kr", "zrr.kr", "shorturl.at", "cutt.ly", "rb.gy", "t.co", "naver.me", "ouo.io", "lrl.kr"];
const BAD_TLD = /\.(xyz|top|click|icu|tk|ml|ga|cf|gq|cn|ru|zip|mov|vip|buzz|monster|cyou|sbs|rest|bond|lol|work|live|life)$/i;
const BAD_WORD = [[/\.apk\b/i, "앱 설치 파일(.apk)이 들어 있습니다"], [/앱\s*(을\s*)?(설치|다운)/, "앱 설치를 요구합니다"], [/본인\s*인증|인증\s*번호/, "본인인증·인증번호를 요구합니다"], [/비밀\s*번호/, "비밀번호를 요구합니다"], [/결제|송금|입금\s*확인/, "결제·송금을 요구합니다"], [/권한\s*(을\s*)?허용/, "휴대폰 권한 허용을 요구합니다"]];
const URL_RE = /((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"']*)?)/gi;
const IP_RE = /^(?:https?:\/\/)?\d{1,3}(?:\.\d{1,3}){3}/;
const ink = "#121934", sub = "#5B6275";
const LEVEL = { safe: ["#1E7B4D", "#E8F6EE", "확인된 상조체크 부고장"], warn: ["#9A6700", "#FFF6DC", "주의 — 누르기 전에 확인하세요"], bad: ["#B42318", "#FDECEA", "위험 — 누르지 마세요"], none: ["#2E3A66", "#E8ECF6", "링크가 없는 문자입니다"] };

function hostOf(u) { try { return new URL(/^https?:/i.test(u) ? u : "http://" + u).hostname.toLowerCase(); } catch { return ""; } }

async function inspect(text) {
  const urls = [...new Set((text.match(URL_RE) || []).filter((u) => !/^\d+\.\d+$/.test(u)))];
  const words = BAD_WORD.filter(([re]) => re.test(text)).map(([, m]) => m);
  const items = [];
  for (const u of urls) {
    const h = hostOf(u), why = [];
    let lv = "warn";
    if (IP_RE.test(u)) { lv = "bad"; why.push("숫자로 된 주소(IP)입니다. 정상 부고장은 이런 주소를 쓰지 않습니다"); }
    else if (h.includes("xn--")) { lv = "bad"; why.push("한글·특수문자로 위장한 주소입니다"); }
    else if (BAD_TLD.test(h)) { lv = "bad"; why.push("사기 문자에 자주 쓰이는 낯선 주소 끝자리입니다"); }
    else if (SHORT.some((s) => h === s || h.endsWith("." + s))) why.push("진짜 주소를 숨기는 짧은 링크입니다");
    else if (h === "sangjocheck.co.kr" || h === "www.sangjocheck.co.kr") {
      const m = u.match(/\/bugo\/([A-Za-z0-9_-]+)/);
      if (m) {
        const ok = await fetch("/bugo/" + m[1], { method: "HEAD" }).then((r) => r.ok).catch(() => false);
        if (ok) { lv = "safe"; why.push("상조체크에서 실제로 발행된 부고장입니다. 앱 설치나 개인정보를 요구하지 않습니다"); }
        else { lv = "warn"; why.push("상조체크 주소지만 내려갔거나 없는 부고장입니다"); }
      } else { lv = "safe"; why.push("상조체크 사이트 주소입니다"); }
    } else why.push("처음 보는 주소입니다. 이 검사로는 안전하다고 확인할 수 없습니다");
    items.push({ u, h, lv, why });
  }
  let lv = urls.length ? (items.some((i) => i.lv === "bad") ? "bad" : items.every((i) => i.lv === "safe") ? "safe" : "warn") : "none";
  if (words.length && lv !== "bad") lv = urls.length ? "bad" : "warn";
  return { lv, items, words };
}

export default function BugoCheck() {
  const [text, setText] = useState(""), [res, setRes] = useState(null), [busy, setBusy] = useState(false);
  const run = async () => { if (!text.trim()) return; setBusy(true); setRes(await inspect(text)); setBusy(false); };
  const share = async () => {
    const url = location.origin + "/bugo-check", t = "부고 문자 받으면 링크 누르기 전에 여기서 3초 확인하세요";
    try { if (navigator.share) await navigator.share({ title: "부고 문자 안전 확인", text: t, url }); else { await navigator.clipboard.writeText(t + "\n" + url); alert("링크를 복사했습니다"); } } catch {}
  };
  const L = res && LEVEL[res.lv];
  const btn = (bg, c) => ({ display: "block", width: "100%", boxSizing: "border-box", textAlign: "center", padding: 14, borderRadius: 12, border: 0, background: bg, color: c, fontWeight: 800, fontSize: 15, marginTop: 8, textDecoration: "none" });
  return (
    <div style={{ color: ink, wordBreak: "keep-all", margin: "8px 0 20px" }}>
      <textarea value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} placeholder="받은 부고 문자를 통째로 길게 눌러 복사한 뒤 여기에 붙여 넣으세요" style={{ width: "100%", boxSizing: "border-box", minHeight: 120, padding: 12, borderRadius: 12, border: "1.5px solid #D9DEEA", fontSize: 15, fontFamily: "inherit" }} />
      <button onClick={run} disabled={busy} style={btn(ink, "#fff")}>{busy ? "확인 중…" : "눌러도 되는지 확인하기"}</button>
      <p style={{ fontSize: 12.5, color: sub, margin: "6px 0 0" }}>붙여 넣은 문자는 서버로 보내지 않고 이 화면에서만 검사합니다. 이 검사는 참고용이며 모든 사기 문자를 걸러내지는 못합니다.</p>
      {res && (
        <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: L[1], border: `2px solid ${L[0]}` }}>
          <b style={{ fontSize: 18, color: L[0] }}>{L[2]}</b>
          {res.words.map((w) => <p key={w} style={{ margin: "6px 0 0", fontSize: 14.5 }}>⚠️ {w}. 정상 부고는 이런 요구를 하지 않습니다.</p>)}
          {res.items.map((i) => (
            <div key={i.u} style={{ marginTop: 10, fontSize: 14 }}>
              <code style={{ fontSize: 13, wordBreak: "break-all", background: "rgba(255,255,255,.7)", padding: "2px 6px", borderRadius: 6 }}>{i.h || i.u}</code>
              {i.why.map((w) => <div key={w} style={{ marginTop: 3 }}>· {w}</div>)}
            </div>
          ))}
          {res.lv === "none" && <p style={{ margin: "6px 0 0", fontSize: 14.5 }}>링크로 인한 위험은 없습니다. 내용이 어색하면 보낸 사람에게 전화로 확인하세요.</p>}
          {res.lv !== "safe" && res.lv !== "none" && <p style={{ margin: "10px 0 0", fontSize: 14.5, fontWeight: 700 }}>보낸 사람에게 전화나 메신저로 먼저 확인하세요. 진짜 부고라면 장례식장 이름만으로도 찾아갈 수 있습니다.</p>}
        </div>
      )}
      {res && res.lv === "bad" && (
        <div style={{ marginTop: 12, padding: 14, borderRadius: 14, background: "#fff", border: "1.5px solid #E3E6EE", fontSize: 14.5, lineHeight: 1.7 }}>
          <b>이미 눌렀다면 바로 할 일</b>
          <div>1. 휴대폰을 비행기 모드로 바꿉니다</div>
          <div>2. 모르는 앱이 설치됐다면 삭제하고 모바일 백신으로 검사합니다</div>
          <div>3. 금융 앱 비밀번호를 바꾸고, 피해가 의심되면 거래 은행에 지급정지를 요청합니다</div>
          <div>4. 118(한국인터넷진흥원) 또는 112에 신고합니다</div>
        </div>
      )}
      <button onClick={share} style={btn("#FEE500", "#191919")}>부모님·가족 단톡방에 알려 주기</button>
      <a href="/bugo" style={btn("#F1F3F7", ink)}>앱 설치 없는 안전한 무료 부고장 만들기 →</a>
    </div>
  );
}
