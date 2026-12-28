import { h, won } from "./view";

// 안전고리: 회사가 안심하고 계약하게 하는 장치.
// 증권을 올리고 기간이 남아 있을 때만 "가입 완료"로 보인다. 그 전과 만료 뒤에는 저절로 "가입 준비 중"이 된다.
export type Cert = { org: string; no: string; amount: number; from: string; until: string; img: string };
export type Safe = { bond?: Cert; pl?: Cert };
export const alive = (c: Cert | undefined, today: string): c is Cert => !!c && !!c.img && c.from <= today && c.until >= today;
export const HOOKS = [
  { key: "bond", ask: "계약금만 받고 사라지면요?", name: "선금보증보험", what: "먼저 내신 돈을 저희가 돌려드려야 하는데 돌려드리지 못하면, 보증기관이 증권에 적힌 금액 안에서 대신 갚습니다." },
  { key: "pl", ask: "직원이 먹고 탈이 나면요?", name: "생산물배상책임보험", what: "납품한 꿀의 결함으로 다치거나 손해가 생겨 저희가 배상해야 할 때, 보험 약관과 한도 안에서 보상합니다." },
] as const;
const day = (s: string) => { const [y, m, d] = s.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };
const tag = (on: boolean) => (on ? h`<span class="st on">가입 완료</span>` : h`<span class="st">가입 준비 중</span>`);
const PROMISE = "검사에 떨어진 꿀은 보내지 않습니다. 계약과 다른 꿀이 왔다면 바꿔 드리거나 돈을 돌려드립니다.";

export function brief(s: Safe, today: string, link: string) {
  return h`<section class="safe" aria-labelledby="safeh"><h2 id="safeh">안전고리는<br>세 개를 겁니다</h2><ul>${HOOKS.map((k) => h`<li>${tag(alive(s[k.key], today))}<b>${k.ask}</b><span>${k.name}</span></li>`)}<li><span class="st on">지금 약속</span><b>꿀이 약속과 다르면요?</b><span>교환 또는 환불</span></li></ul><a class="btn line" href="${link}">안전고리 자세히 보기</a></section>`;
}
export function safeBody(s: Safe, today: string, img: (k: string) => string, start: string) {
  const all = HOOKS.every((k) => alive(s[k.key], today));
  return h`<div class="stack"><h1>${alive(s.bond, today) ? h`저희를 믿지 마세요.<br>증권을 믿으세요.` : h`말로 안심시키지<br>않겠습니다`}</h1><p>${all ? "큰돈을 처음 보는 곳에 맡기는 일입니다. 그래서 저희 말 대신 증권을 걸어 두었습니다." : "큰돈을 처음 보는 곳에 맡기는 일입니다. 그래서 저희 말 대신 증권을 걸겠습니다. 준비 중인 것은 준비 중이라고 적고, 가입하면 이 자리에 증권을 그대로 올립니다."}</p></div>
<ol class="hooks">${HOOKS.map((k, i) => { const c = s[k.key], on = alive(c, today); return h`<li><span class="n">${i + 1}</span>${tag(on)}<h2>${k.ask}</h2><h3>${k.name}</h3><p>${k.what}</p>${on ? h`<dl class="kv num"><dt>기관</dt><dd>${c!.org}</dd><dt>증권번호</dt><dd>${c!.no}</dd><dt>보장 금액</dt><dd>${won(c!.amount)}</dd><dt>기간</dt><dd>${day(c!.from)}부터<br>${day(c!.until)}까지</dd></dl><a class="cert" href="${img(c!.img)}" target="_blank" rel="noopener"><img src="${img(c!.img)}" alt="${k.name} 증권" loading="lazy"><span>증권 크게 보기</span></a>${k.key === "bond" ? h`<p class="sub small">다른 회사의 이름을 가린 실제 증권입니다. 계약하시면 우리 회사 이름으로 된 증권을 따로 드리고, 진행 화면에서도 보실 수 있습니다.</p>` : ""}` : h`<div class="slot"><b>증권이 걸릴 자리</b><span>가입하면 기관, 번호, 금액, 기간과 함께 공개합니다.</span></div>`}</li>`; })}
<li><span class="n">3</span><span class="st on">지금 약속</span><h2>꿀이 약속과 다르면요?</h2><h3>교환 또는 환불</h3><p>${PROMISE}</p><p>뜬 날짜와 장소, 검사 기관과 성적서 번호는 진행 화면과 기여 확인서에 남습니다.</p></li></ol>
<p class="sub small">보험과 보증은 각 증권과 약관에 적힌 조건과 한도에 따라 보상됩니다.</p><a class="btn" href="${start}">우리 회사 선물 계산하기</a>`;
}
export const SAFE_CSS = `.st{display:inline-block;align-self:flex-start;padding:3px 10px;border-radius:6px;font-size:14px;font-weight:700;background:#f6ead2;color:#7a4a06}.st.on{background:var(--go);color:#fff}
.safe{display:flex;flex-direction:column;gap:14px;background:var(--sky);border-radius:16px;padding:22px 20px}.safe li{display:grid;gap:2px;padding:14px 0;border-top:1px solid #bccdd2}.safe li .st{justify-self:start;margin-bottom:4px}.safe li b{font:800 19px/1.4 var(--big);letter-spacing:-.04em}.safe li>span:last-child{color:#41524b}
.hooks{display:grid;gap:18px}.hooks li{position:relative;display:flex;flex-direction:column;gap:9px;border:1px solid var(--line);border-radius:16px;padding:22px 20px;background:#fff}.hooks .n{position:absolute;right:20px;top:14px;font:800 44px/1 var(--big);color:#e4ebe8}.hooks h2{font-size:22px}.hooks h3{color:#8a5408}
.slot{display:grid;gap:2px;place-items:center;text-align:center;border:2px dashed #9fb0a9;border-radius:12px;padding:34px 18px;margin-top:6px;color:var(--sub)}.slot b{color:var(--ink)}.cert{display:block;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:6px;text-align:center;font-weight:700}.cert img{width:100%}.cert span{display:block;padding:12px}`;
