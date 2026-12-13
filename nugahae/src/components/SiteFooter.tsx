import Link from "next/link";
const FAMILY = "utm_source=nugahae&utm_medium=family";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-page-alt">
      <div className="mx-auto max-w-5xl space-y-2 px-5 py-8 text-[0.8rem] leading-relaxed text-ink-soft">
        <p className="font-bold text-ink">누가해</p>
        <p>
          <Link className="underline" href="/terms">이용약관</Link> · <Link className="font-bold underline" href="/privacy">개인정보처리방침</Link> ·{" "}
          <Link className="underline" href="/guide">사용 설명서</Link> ·{" "}
          <Link className="underline" href="/yangsik">양식 모음</Link>
        </p>
        <p>
          디시전에스(DecisionS) · 대표 이덕희 · 사업자등록번호 666-45-01149 · 통신판매업신고 제2026-충북충주-0005호
        </p>
        <p>충청북도 충주시 갱고개로 235-1, 3층 (연수동)</p>
        <p>
          운영사 디시전에스의 다른 서비스 ·{" "}
          <a className="underline" href={`https://sangjocheck.co.kr/?${FAMILY}`}>상조체크</a> ·{" "}
          <a className="underline" href={`https://werkorea.co.kr/?${FAMILY}`}>WER</a>
        </p>
      </div>
    </footer>
  );
}
