import BugoDecoder from "@/components/BugoDecoder";

export const metadata = {
  title: "부고 해석기 — 누구 상인지·빈소·발인·부의금·위로 문구 한 번에 | 상조체크",
  description: "받은 부고 문자를 붙여 넣으면 OO상 뜻, 빈소 위치, 발인 시간, 종교별 조문 예절, 부의금, 위로 문구, 링크 안전까지 3초 만에 알려 드립니다. 무료, 문자는 저장하지 않습니다.",
  alternates: { canonical: "/bugo-decode" },
};

export default function Page() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "24px 16px 60px" }}>
      <BugoDecoder />
    </main>
  );
}
