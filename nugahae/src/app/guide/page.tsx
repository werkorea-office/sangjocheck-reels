import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "사용 설명서 — 누가해",
  description: "한 줄 쓰고 링크 보내면 끝. 받는 분은 빈칸에 이름만 쓰면 됩니다. 가입·앱 설치 없음.",
  openGraph: { title: "누가해? 사용 설명서", description: "한 줄 쓰고 링크 보내면 끝. 받는 분은 빈칸에 이름만.", images: [{ url: "/nugahae/og/board.jpg", width: 1200, height: 630 }] },
  alternates: { canonical: "/guide" },
};

const USES = [
  {
    who: "자원봉사센터",
    line: "12월 24일 오전 9시 김장 봉사 배추 절이기 20명, 양념 버무리기 20명, 포장 배달 6명",
    rows: [["배추 절이기", "20명", "김순자 외 19명", true], ["양념 버무리기", "20명", "박정호 외 12명", false], ["포장 배달", "6명", "이민수 외 3명", false]] as const,
    note: "자리가 차면 그 칸만 마감, 늦은 분은 대기로.",
  },
  {
    who: "탁구 동호회",
    line: "토요일 오후 2시 탁구 정기전 참석",
    rows: [["갈게요", "", "최영수 외 11명", false], ["못 가요", "", "한미경 외 2명", false]] as const,
    note: "누가 오는지 한눈에. 아직 답 안 한 사람도 골라 줘요.",
  },
  {
    who: "우리 가족",
    line: "12월 25일 엄마 생신 어디서 모일까 큰집, 한정식집, 우리집",
    rows: [["큰집", "", "형, 누나", false], ["한정식집", "", "나, 막내, 형수", false], ["우리집", "", "", false]] as const,
    note: "고르면 바로 표가 모여요. 준비물 맡기도 같은 방법.",
  },
];

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2.6rem_1fr] gap-3">
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border-2 border-ink font-hand text-[1.7rem] leading-none">
        {n}
      </span>
      <div>
        <p className="text-[1.15rem] font-extrabold">{title}</p>
        <div className="mt-1 text-ink-soft">{children}</div>
      </div>
    </li>
  );
}

export default function Guide() {
  return (
    <>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3">
          <Logo />
          <Link href="/new" className="rounded-lg border-2 border-ink px-4 py-2 font-bold">신청표 만들기</Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl">
        {/* 첫 화면: 단톡방의 그 한마디 → 당번표 */}
        <section className="grid-paper px-5 pb-10 pt-8">
          <p className="inline-block rounded-2xl rounded-bl-sm bg-marker px-4 py-2 text-[1.15rem] font-bold">이번 주 누가 할래?</p>
          <p className="mt-2 pl-2 text-ink-soft">…(아무도 대답이 없다)</p>
          <h1 className="mt-6 text-[2rem] font-extrabold leading-[1.25] tracking-[-0.02em]">
            이제 링크 하나 보내면
            <br />
            빈칸이 알아서 채워져요
          </h1>
          <p className="mt-3 text-[1.05rem] text-ink-soft">가입도, 앱 설치도, 비밀번호도 없습니다. 이름만 쓰면 끝.</p>

          <div className="relative mt-6 overflow-hidden rounded-xl border-2 border-ink bg-paper">
            <p className="border-b-2 border-ink px-4 py-2 font-extrabold">12/24(목) 김장 봉사</p>
            {[["배추 절이기", "김순자", false], ["양념 버무리기", "박정호", false], ["포장 배달", "", true]].map(([label, name, empty]) => (
              <div key={label as string} className="grid grid-cols-[7.5rem_1fr] border-b border-line last:border-b-0">
                <span className="border-r border-line px-4 py-3 font-bold">{label}</span>
                {empty ? (
                  <span className="m-1.5 rounded-md bg-marker px-3 py-1.5 font-bold">빈칸 — 눌러서 이름 쓰기</span>
                ) : (
                  <span className="px-4 py-2 font-hand text-[1.7rem] leading-tight">{name}</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 py-10">
          <h2 className="text-[1.5rem] font-extrabold">만드는 분 (총무님)</h2>
          <ol className="mt-5 space-y-6">
            <Step n={1} title="한 줄로 쓰세요">
              단톡방에 쓰듯이 쓰면 날짜·시간·칸·인원을 알아서 나눠요.
              <p className="mt-2 rounded-lg border border-line bg-page-alt px-3 py-2 text-ink">12월 24일 김장 봉사 46명</p>
            </Step>
            <Step n={2} title="확인하고 만들기">
              미리보기를 보며 날짜, 칸 이름, 인원만 고치면 됩니다. 종이 당번표 사진을 찍어 올려도 돼요.
            </Step>
            <Step n={3} title="링크를 보내세요">
              단톡방, 문자, 밴드 어디든 붙여 넣기. 관리 링크는 내 휴대폰에 따로 저장돼요.
            </Step>
          </ol>
        </section>

        <section className="bg-page-alt px-5 py-10">
          <h2 className="text-[1.5rem] font-extrabold">받는 분</h2>
          <ol className="mt-5 space-y-6">
            <Step n={1} title="링크를 누르세요">집, 회사, 서울 출장지 어디서든 괜찮아요.</Step>
            <Step n={2} title="노란 빈칸에 이름 쓰기">누른 순서대로 자리가 들어가요. 못 가게 되면 &lsquo;내 신청&rsquo;에서 취소.</Step>
          </ol>
        </section>

        <section className="px-5 py-10">
          <h2 className="text-[1.5rem] font-extrabold">총무님이 안 해도 되는 일</h2>
          <dl className="mt-5 space-y-4">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="w-12 shrink-0 text-center -rotate-6 rounded border-[3px] border-stamp px-1.5 text-[0.95rem] font-extrabold text-stamp">마감</span>
              <div><dt className="font-extrabold">정원 세기</dt><dd className="text-ink-soft">자리가 차면 마감 도장이 찍혀요. 동시에 눌러도 넘치지 않아요.</dd></div>
            </div>
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="w-12 shrink-0 text-center rounded bg-marker px-1.5 text-[0.95rem] font-extrabold">대기</span>
              <div><dt className="font-extrabold">빈자리 채우기</dt><dd className="text-ink-soft">누가 취소하면 대기 1번이 자동으로 들어가요.</dd></div>
            </div>
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="w-12 shrink-0 text-center rounded border-2 border-ink px-1.5 text-[0.95rem] font-extrabold">명단</span>
              <div><dt className="font-extrabold">안 한 사람 찾기</dt><dd className="text-ink-soft">회원 명단을 붙여 넣으면 아직 신청 안 한 분과 독촉 문구를 만들어 줘요.</dd></div>
            </div>
          </dl>
        </section>

        <section className="bg-page-alt px-5 py-10">
          <h2 className="text-[1.5rem] font-extrabold">이렇게 쓰세요</h2>
          <p className="mt-1 text-ink-soft">문장을 누르면 그대로 신청표가 만들어져요.</p>
          <div className="mt-5 space-y-6">
            {USES.map((u) => (
              <article key={u.who} className="rounded-xl border-2 border-ink bg-paper p-4">
                <h3 className="text-[1.2rem] font-extrabold">{u.who}</h3>
                <Link href={`/new?text=${encodeURIComponent(u.line)}`} className="mt-2 block rounded-lg bg-marker/60 px-3 py-2 font-bold underline decoration-ink/30 underline-offset-4">
                  &ldquo;{u.line}&rdquo;
                </Link>
                <div className="mt-3 overflow-hidden rounded-lg border border-line">
                  {u.rows.map(([label, cap, names, full]) => (
                    <div key={label} className="grid grid-cols-[8.5rem_1fr_auto] items-center border-b border-line last:border-b-0">
                      <span className="border-r border-line px-3 py-2 text-[0.95rem] font-bold">
                        {label}
                        {cap && <span className="ml-1 font-normal text-ink-soft">{cap}</span>}
                      </span>
                      <span className={`px-3 py-1 font-hand text-[1.4rem] leading-tight ${names ? "" : "text-ink-soft/50"}`}>{names || "—"}</span>
                      {full ? <span className="mr-2 -rotate-6 rounded border-2 border-stamp px-1 text-[0.8rem] font-extrabold text-stamp">마감</span> : <span />}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[0.95rem] text-ink-soft">{u.note}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="px-5 py-10">
          <h2 className="text-[1.5rem] font-extrabold">신청표는 세 가지</h2>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            <div className="grid grid-cols-[5rem_1fr] gap-2 py-3"><dt className="font-extrabold">맡기</dt><dd className="text-ink-soft">칸마다 인원을 정해 누가 무엇을 할지 (봉사 당번, 준비물, 차량)</dd></div>
            <div className="grid grid-cols-[5rem_1fr] gap-2 py-3"><dt className="font-extrabold">참석</dt><dd className="text-ink-soft">갈게요 / 못 가요 (정모, 회식, 예배 후 모임)</dd></div>
            <div className="grid grid-cols-[5rem_1fr] gap-2 py-3"><dt className="font-extrabold">정하기</dt><dd className="text-ink-soft">보기 중에 고르기 (장소, 날짜, 메뉴). 여러 개 고르기도 돼요.</dd></div>
          </dl>
        </section>

        <section className="px-5 pb-12">
          <div className="rounded-xl border-2 border-ok/60 bg-paper p-4">
            <p className="font-extrabold text-ok">안심하세요</p>
            <p className="mt-1 text-ink-soft">누가해는 이름만 받아요. 비밀번호, 계좌번호, 인증번호, 앱 설치를 절대 요구하지 않습니다. 링크 미리보기에 만든 분 이름이 함께 나와요.</p>
          </div>
          <Link href="/new" className="mt-6 block rounded-xl bg-ink py-4 text-center text-[1.2rem] font-extrabold text-paper">
            무료로 신청표 만들기
          </Link>
          <p className="mt-3 text-center text-ink-soft">nugahae.com</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
