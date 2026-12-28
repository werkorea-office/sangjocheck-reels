# 누가해 배포 메모
- Vercel 프로젝트: nugahae (루트 nugahae/, basePath /nugahae)
- DB: Neon neon-indigo-cloud (누가해 전용 DB, public 스키마), 최초 1회 POST /nugahae/api/setup
- 상조체크 sangjocheck.co.kr/nugahae 로 연결(rewrite)
- 2026-12-14 ANTHROPIC_API_KEY 등록(종이 당번표 사진으로 만들기 활성화)
- 2026-12-14 AI 키 교체
- 2026-12-24 동네화가 시험판: /nugahae/dongnehwaga (src/dongnehwaga, DB는 dongnehwaga 스키마, 표는 처음 열 때 저절로 만들어짐, 관리자 비밀번호는 OPS_PASSWORD)
- 2026-12-26 파이브세컨즈 시험판: /nugahae/five (src/fiveseconds, DB는 fiveseconds 스키마, 표는 처음 쓸 때 저절로 만들어짐, 시험 결과는 /nugahae/five/admin, 비밀번호는 OPS_PASSWORD)
- 2026-12-29 한 회사, 한 양봉장 시험판: /nugahae/honey (src/honey, DB는 honey 스키마, 표는 처음 열 때 저절로 만들어짐, 관리자는 /nugahae/honey/admin, 비밀번호는 한 번짜리 링크로 정함). 이름과 주소는 src/honey/view.ts의 NAME, PREFIX. 회사 화면에 농가가 받는 값·벌통 수를 내보내지 말 것
- 꿀(honey): DATA_GO_KR_KEY(공공데이터포털 국세청 사업자 상태조회 열쇠, 선택). HONEY_KEY 또는 CRON_SECRET 이 바뀌면 잠가 둔 농가 계좌를 다시 받아야 함
