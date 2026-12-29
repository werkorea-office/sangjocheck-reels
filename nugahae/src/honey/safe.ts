import { h, won } from "./view";

// 안심 보장: 회사가 안심하고 계약하게 하는 장치.
// 증권을 올리고 기간이 남아 있을 때만 "가입 완료"로 보인다. 그 전과 만료 뒤에는 자동으로 "가입 준비 중"이 된다.
export type Cert = { org: string; no: string; amount: number; from: string; until: string; img: string };
export type Safe = { bond?: Cert; pl?: Cert };
export const alive = (c: Cert | undefined, today: string): c is Cert => !!c && !!c.img && c.from <= today && c.until >= today;
export const HOOKS = [
  { key: "bond", ask: "계약금은 안전한가요?", name: "선금보증보험", what: "디시전에스가 선금을 반환해야 하는데 반환하지 못하면, 보증기관이 증권에 기재된 금액 한도에서 대신 지급해요." },
  { key: "pl", ask: "제품으로 피해가 생기면 어떻게 하나요?", name: "생산물배상책임보험", what: "납품한 꿀의 결함으로 피해가 발생해 디시전에스가 배상 책임을 질 때, 보험 약관과 한도에 따라 보상해요." },
] as const;
const day = (s: string) => { const [y, m, d] = s.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };
const tag = (on: boolean) => (on ? h`<span class="st on">가입 완료</span>` : h`<span class="st">가입 준비 중</span>`);
const PROMISE = "품질 검사에 불합격한 꿀은 납품하지 않아요. 계약과 다른 제품이 납품되면 교환하거나 환불해 드려요.";

export function brief(s: Safe, today: string, link: string) {
  return h`<section class="safe" aria-labelledby="safeh"><h2 id="safeh">안심하고 계약하는<br>세 가지 보장</h2><ul>${HOOKS.map((k) => h`<li>${tag(alive(s[k.key], today))}<b>${k.ask}</b><span>${k.name}</span></li>`)}<li><span class="st on">시행 중</span><b>계약과 다른 꿀이 오면 어떻게 하나요?</b><span>교환 또는 환불</span></li></ul><a class="btn line" href="${link}">안심 보장 자세히 보기</a></section>`;
}
export function safeBody(s: Safe, today: string, img: (k: string) => string, start: string) {
  const all = HOOKS.every((k) => alive(s[k.key], today));
  return h`<div class="stack"><h1>${alive(s.bond, today) ? h`보증보험 증권으로<br>계약금을 보호해요` : h`안심하고 계약하실 수 있도록<br>준비하고 있어요`}</h1><p>${all ? "가입한 보험과 보증의 증권을 공개해요." : "보험과 보증의 가입 상태를 그대로 표시하고, 가입이 완료되면 증권을 공개해요."}</p></div>
<ol class="hooks">${HOOKS.map((k, i) => { const c = s[k.key], on = alive(c, today); return h`<li><span class="n">${i + 1}</span>${tag(on)}<h2>${k.ask}</h2><h3>${k.name}</h3><p>${k.what}</p>${on ? h`<dl class="kv num"><dt>기관</dt><dd>${c!.org}</dd><dt>증권번호</dt><dd>${c!.no}</dd><dt>보장 금액</dt><dd>${won(c!.amount)}</dd><dt>기간</dt><dd>${day(c!.from)}부터<br>${day(c!.until)}까지</dd></dl><a class="cert" href="${img(c!.img)}" target="_blank" rel="noopener"><img src="${img(c!.img)}" alt="${k.name} 증권" loading="lazy"><span>증권 크게 보기</span></a>${k.key === "bond" ? h`<p class="sub small">다른 회사의 이름을 가린 실제 증권이에요. 계약하시면 우리 회사 이름으로 된 증권을 따로 드리고, 진행 화면에서도 보실 수 있어요.</p>` : ""}` : h`<div class="slot"><b>증권 공개 예정</b><span>가입 후 기관, 증권번호, 금액, 기간을 공개해요.</span></div>`}</li>`; })}
<li><span class="n">3</span><span class="st on">시행 중</span><h2>계약과 다른 꿀이 오면 어떻게 하나요?</h2><h3>교환 또는 환불</h3><p>${PROMISE}</p><p>채밀 날짜와 장소, 검사 기관과 성적서 번호는 진행 화면과 기여 확인서에서 확인할 수 있어요.</p></li></ol>
<p class="sub small">보험과 보증은 각 증권과 약관에 적힌 조건과 한도에 따라 보상돼요.</p><a class="btn" href="${start}">예상 금액 확인하기</a>`;
}
export const SAFE_CSS = `.st{display:inline-block;align-self:flex-start;padding:3px 10px;border-radius:6px;font-size:14px;font-weight:700;background:#ffe98a;color:#5c4300}.st.on{background:var(--go);color:#fff}
.safe{display:flex;flex-direction:column;gap:14px;background:var(--sky);border-radius:16px;padding:22px 20px}.safe li{display:grid;gap:2px;padding:14px 0;border-top:1px solid #e6e6e6}.safe li .st{justify-self:start;margin-bottom:4px}.safe li b{font:800 19px/1.4 var(--big);letter-spacing:-.04em}.safe li>span:last-child{color:#5f5f5f}
.hooks{display:grid;gap:18px}.hooks li{position:relative;display:flex;flex-direction:column;gap:9px;border:1px solid var(--line);border-radius:16px;padding:22px 20px;background:#fff}.hooks .n{position:absolute;right:20px;top:14px;font:800 44px/1 var(--big);color:#dcdcdc}.hooks h2{font-size:22px}.hooks h3{color:#8a5408}
.slot{display:grid;gap:2px;place-items:center;text-align:center;border:2px dashed #b5b5b5;border-radius:12px;padding:34px 18px;margin-top:6px;color:var(--sub)}.slot b{color:var(--ink)}.cert{display:block;border:1px solid var(--line);border-radius:10px;overflow:hidden;margin-top:6px;text-align:center;font-weight:700}.cert img{width:100%}.cert span{display:block;padding:12px}`;
