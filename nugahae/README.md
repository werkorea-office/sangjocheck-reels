# 누가해

링크 하나로 끝나는 **칸 맡기 신청표**입니다. 정원이 차면 자동 마감, 취소하면 대기자가 자동 확정됩니다. 기준 문서: [`docs/PLAN.md`](docs/PLAN.md)

## 실행법

```bash
pnpm install
cp .env.example .env.local   # DATABASE_URL 등 입력
pnpm db:apply                # supabase/migrations/0001_init.sql 적용
pnpm dev
```

## 검사

```bash
pnpm typecheck && pnpm lint && pnpm test   # 단위·DB 테스트(TEST_DATABASE_URL 있을 때 DB 포함)
pnpm build && E2E_DATABASE_URL=... pnpm e2e  # 데모 시나리오(신청→대기→취소 승계→독촉 문구)
```

## 배포(Vercel + Supabase)

1. Supabase 프로젝트 생성 → SQL Editor에 `supabase/migrations/0001_init.sql` 실행(pg_cron 정리 작업 자동 등록).
2. Supabase → Connect → Transaction pooler(6543) 연결 문자열을 `DATABASE_URL`로 사용.
3. Vercel에 저장소 연결, 환경변수 `DATABASE_URL`, `OPS_PASSWORD`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL` 입력 → 배포.
4. `vercel.json`의 크론이 매일 04:00(KST) `/api/cron/cleanup`을 호출합니다.

## 3분 데모

1. `/` 첫 화면에서 노란 빈칸을 눌러 체험 → [신청표 만들기]
2. 교회 선택 → "이번 주일 주방 봉사 4명, 주차 안내 2명" → 링크 만들기
3. 다른 휴대폰으로 신청 링크 열기 → 빈칸 신청, 꽉 찬 칸은 대기 신청 → 취소하면 대기자 자동 확정
4. 관리 링크 → 명단 붙여넣기 → 독촉 문구 복사, 대신 적기, 다음 회차 복제
5. "모임 공간으로 묶기" → 모임 링크를 단톡방 공지에 고정 → 장부 확인

## 환경변수

| 이름 | 설명 |
|---|---|
| DATABASE_URL | Supabase 트랜잭션 풀러 연결 문자열(서버 전용) |
| AI_PROVIDER | anthropic / openai / none (none이면 규칙 파서만 사용) |
| ANTHROPIC_API_KEY, OPENAI_API_KEY | AI 키(선택) |
| AI_DAILY_CAP | 하루 AI 호출 상한(기본 500) |
| OPS_PASSWORD | 운영 지표 화면 비밀번호 |
| CRON_SECRET | 정리 크론 보호 값 |
| NEXT_PUBLIC_SITE_URL | 사이트 주소 |

## 설계 가정

1. **DB 접속 방식:** 계획서의 "service role 클라이언트" 대신 서버가 `DATABASE_URL`로 Postgres에 직접 접속합니다(`postgres` 라이브러리, prepare 비활성화). 로컬 Postgres로 같은 SQL을 그대로 테스트할 수 있고 클라이언트 키가 아예 필요 없습니다. 모든 테이블은 RLS가 켜져 있고 정책이 0개라 anon·authenticated 역할은 접근할 수 없습니다(테스트로 확인).
2. **신청 처리:** `sign_up` 함수가 신청표 행을 `FOR UPDATE`로 잠근 뒤 판정(쓰기 없음) → 저장 → 대기자 승계 순으로 처리합니다. 정원 1칸에 20명이 동시에 신청해도 1명 확정·19명 대기가 됩니다(테스트). 대기 불가 신청표에서 만석 칸이 하나라도 있으면 아무것도 바꾸지 않습니다.
7. **v5 통일 구조:** 참석·정하기·맡기를 모두 "칸이 있는 신청표"로 표현합니다. 참석 = [참석][불참] 무제한 칸 2개, 정하기 = 보기마다 무제한 칸.
9. **AI 연결:** 1단계 출시는 규칙 파서만 씁니다(키 없이 동작). AI 키 연결은 `/api/parse`에서 보강합니다.
10. **장부 공개 범위:** 모임 페이지의 사람별 횟수는 개인정보라 모임 관리 링크가 있는 총무에게만 보입니다.
12. **사진으로 신청표 만들기:** `/api/parse-photo`가 사진(긴 변 1600px로 줄여 전송)을 Anthropic 비전 모델에 한 번 보내 칸·인원만 읽습니다. 사람 이름·전화번호는 옮기지 않도록 지시하고, 결과는 zod로 다시 검증합니다. 사진은 저장하지 않습니다. 기기당 하루 5회, AI 하루 상한에서 5회분 차감. 키가 없으면 '준비 중' 안내.
11. **카톡 미리보기 이미지:** 공유 링크에 `?v=`를 붙여 매번 새 주소로 공유합니다. 동적 미리보기 이미지는 배포 후 실제 카톡으로 확인하며 추가합니다.
8. **전화 뒷자리:** 신청표마다 켜고 끄는 선택 기능입니다(학교·복지관 장르 기본 켬). 켜면 다른 기기에서도 이름+뒷자리로 본인 확인됩니다.
3. **Next.js 16:** `middleware` 대신 `proxy.ts`로 기기 ID 쿠키(`wid`, 1년, httpOnly)를 발급합니다.
4. **shadcn/ui:** 이 개발 환경에서는 외부 컴포넌트 저장소 접근이 막혀 있어, 필요한 버튼·입력 등은 Tailwind로 직접 만듭니다. 화면 규칙(큰 글씨·큰 버튼)은 계획서 3.7을 따릅니다.
5. **"9일, 10일"처럼 일(日)만 쓴 날짜:** 이번 달 날짜가 이미 지났으면 다음 달로 봅니다.
6. **요일만 쓴 경우:** 오늘과 같은 요일이면 다음 주로 봅니다("이번"을 붙이면 오늘 포함).
