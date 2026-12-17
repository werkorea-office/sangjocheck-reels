// 5대 장르 + 그냥 쓰기. 화면 문구·색·추천 문장·기본 옵션을 한곳에서 관리한다.
export type GenreKey = "church" | "family" | "club" | "school" | "welfare" | "free";

export interface GenreInfo {
  key: GenreKey;
  name: string;
  pitch: string; // 카드 한 줄
  color: string; // 장르 색(라벨·선)
  tint: string; // 옅은 바탕
  image?: string;
  examples: string[]; // 한 줄 추천 문장
  askPhone4: boolean; // 전화 뒷자리 기본값
}

export const GENRES: GenreInfo[] = [
  {
    key: "church",
    image: "/nugahae/images/genre-church.webp",
    name: "교회·성당",
    pitch: "주일 주방·주차·성가대 간식 당번",
    color: "#2B3A8C",
    tint: "#EEF0FA",
    examples: [
      "이번 주일 주방 봉사 4명, 주차 안내 2명, 성가대 간식 2명",
      "다음 주일 꽃꽂이 1명, 안내 2명",
      "성탄 예배 후 점심 준비 6명, 설거지 4명",
    ],
    askPhone4: false,
  },
  {
    key: "family",
    name: "가족·돌봄",
    pitch: "부모님 병원 동행, 병간호 교대",
    color: "#C2571A",
    tint: "#FCF0E6",
    image: "/nugahae/images/genre-family.webp",
    examples: [
      "18일, 25일 엄마 병원 누가 모시고 갈 수 있어?",
      "김장 준비물 배추 고춧가루 김치통 누가 가져올래",
      "아버지 병간호 월 화 수 목 금 야간 교대",
    ],
    askPhone4: false,
  },
  {
    key: "club",
    name: "동호회·모임",
    pitch: "카풀·간식·준비물, 빈자리 채우기",
    color: "#2F7D3B",
    tint: "#EAF5EC",
    image: "/nugahae/images/genre-club.webp",
    examples: [
      "토요일 파크골프 차량 3대, 간식 1명, 생수 1명",
      "등산 정모 차량 2대 태워줄 사람",
      "송년회 23일 아니면 26일",
    ],
    askPhone4: false,
  },
  {
    key: "school",
    image: "/nugahae/images/genre-school.webp",
    name: "학교·학부모",
    pitch: "교통봉사·급식 모니터링 신청",
    color: "#1F6E99",
    tint: "#E8F3F9",
    examples: [
      "녹색어머니 교통봉사 월 2명, 화 2명, 수 2명, 목 2명, 금 2명",
      "급식 모니터링 3월 4명, 4월 4명",
      "학급 체험학습 인솔 도우미 3명",
    ],
    askPhone4: true,
  },
  {
    key: "welfare",
    image: "/nugahae/images/genre-welfare.webp",
    name: "복지관·봉사",
    pitch: "오전조·오후조 배정, 행사 지원",
    color: "#6B3FA0",
    tint: "#F2ECF9",
    examples: [
      "복지관 배식 오전조 5명, 오후조 5명",
      "토요일 경로당 봉사 3명 필요",
      "바자회 행사 지원 판매 4명, 정리 3명",
    ],
    askPhone4: true,
  },
];

export const FREE_GENRE: GenreInfo = {
  key: "free",
  name: "그냥 쓰기",
  pitch: "어떤 모임이든",
  color: "#1E2A55",
  tint: "#EEF1F7",
  examples: ["회비 걷기 누가 맡아줄래", "다음 주 수요일 저녁 7시 반 회식"],
  askPhone4: false,
};

export function genreOf(key: string | null | undefined): GenreInfo {
  return GENRES.find((g) => g.key === key) ?? FREE_GENRE;
}
