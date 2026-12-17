import Image from "next/image";
import Link from "next/link";
import { HeroRoster } from "@/components/HeroRoster";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { GENRES } from "@/lib/genres";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Logo />
          <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[0.95rem] sm:gap-2 sm:text-base">
            <Link href="/guide" className="px-1.5 py-2 font-bold text-ink-soft sm:px-2">사용법</Link>
            <Link href="/my" className="px-1.5 py-2 font-bold text-ink-soft sm:px-2">내 모임함</Link>
            <Link href="/new" className="rounded-lg border-2 border-ink px-3 py-2 font-bold sm:px-4">신청표 만들기</Link>
          </span>
        </div>
      </header>

      <main>
        {/* 첫 화면: 당번표가 주인공 */}
        <section className="grid-paper">
          <div className="mx-auto grid max-w-5xl gap-10 px-5 pb-14 pt-10 md:grid-cols-[1.05fr_1fr] md:items-center md:pt-16">
            <div>
              <h1 className="text-[2.1rem] font-extrabold leading-[1.25] tracking-[-0.02em] md:text-[2.7rem]">
                링크 하나로 끝나는
                <br />
                칸 맡기 신청표
              </h1>
              <p className="mt-4 max-w-[30ch] text-[1.1rem] text-ink-soft">
                앱 설치도, 회원가입도 없습니다. 링크를 받은 분은 이름만 쓰고 빈칸을 누르면 됩니다.
              </p>
              <Link
                href="/new"
                className="mt-7 inline-flex h-14 items-center justify-center rounded-xl bg-ink px-7 text-[1.1rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)]"
              >
                신청표 만들기
              </Link>
              <p className="mt-3 text-[0.9rem] text-ink-soft">한 줄만 쓰면 칸은 알아서 만들어 드려요.</p>
            </div>
            <HeroRoster />
          </div>
        </section>

        {/* 장르 */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-5xl px-5 py-14">
            <h2 className="text-[1.6rem] font-extrabold tracking-[-0.01em]">무엇을 나눠 맡길까요?</h2>
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {GENRES.map((g) => (
                <li key={g.key}>
                  <Link
                    href={`/new?genre=${g.key}`}
                    className="flex items-center gap-4 rounded-xl border-2 border-line bg-paper p-3 pr-4 transition-colors hover:border-ink"
                  >
                    <span
                      className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg text-[1.7rem] font-extrabold"
                      style={{ background: g.tint, color: g.color }}
                      aria-hidden="true"
                    >
                      {g.image ? (
                        <Image src={g.image} alt="" fill sizes="80px" className="object-cover" />
                      ) : (
                        g.name.slice(0, 1)
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[1.15rem] font-extrabold" style={{ color: g.color }}>
                        {g.name}
                      </span>
                      <span className="block text-ink-soft">{g.pitch}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 진행 순서: 실제 순서가 있는 내용이라 번호를 쓴다 */}
        <section className="bg-page-alt">
          <div className="mx-auto max-w-5xl px-5 py-14">
            <h2 className="text-[1.6rem] font-extrabold tracking-[-0.01em]">이렇게 돌아갑니다</h2>
            <ol className="mt-6 grid gap-6 md:grid-cols-3">
              {[
                ["한 줄 쓰기", "“이번 주일 주방 봉사 4명, 주차 2명”처럼 평소 말투로 쓰면 칸과 정원이 만들어져요."],
                ["카톡방에 링크 올리기", "만든 링크를 원래 쓰던 단톡방에 붙이면 끝이에요. 받는 분은 아무것도 깔지 않아요."],
                ["빈칸이 저절로 채워짐", "정원이 차면 자동으로 마감되고, 누가 취소하면 대기하던 분이 자동으로 확정돼요."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="hand grid size-12 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-[1.8rem]">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[1.15rem] font-extrabold">{t}</span>
                    <span className="mt-1 block text-ink-soft">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 총무가 덜게 되는 일 */}
        <section>
          <div className="mx-auto max-w-5xl px-5 py-14">
            <h2 className="text-[1.6rem] font-extrabold tracking-[-0.01em]">총무님이 이제 안 하셔도 되는 일</h2>
            <dl className="mt-6 divide-y divide-line border-y-2 border-ink">
              {[
                ["인원 세기", "칸마다 몇 명이 찼는지 화면에 바로 보여요."],
                ["빠진 자리 메우기", "취소가 나오면 대기자가 순서대로 자동 확정돼요."],
                ["안 한 사람 챙기기", "명단을 붙여 넣으면 아직 신청 안 한 분 이름으로 독촉 문구를 만들어 드려요."],
                ["기록 정리", "모임으로 묶어 두면 누가 몇 번 봉사했는지 장부로 남아요."],
              ].map(([t, d]) => (
                <div key={t} className="grid gap-1 py-4 md:grid-cols-[14rem_1fr]">
                  <dt className="text-[1.1rem] font-extrabold">{t}</dt>
                  <dd className="text-ink-soft">{d}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-10">
              <Link
                href="/new"
                className="inline-flex h-14 items-center justify-center rounded-xl bg-ink px-7 text-[1.1rem] font-bold text-paper shadow-[4px_4px_0_var(--marker-deep)]"
              >
                신청표 만들기
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
