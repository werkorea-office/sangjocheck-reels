import { NextResponse, type NextRequest } from "next/server";

// 첫 방문 기기에 무작위 기기 ID 쿠키(1년, httpOnly)를 발급한다. 로그인 대신 응답 수정 권한·지표에 사용.
const COOKIE = "wid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function proxy(request: NextRequest) {
  const current = request.cookies.get(COOKIE)?.value;
  if (current && UUID.test(current)) return NextResponse.next();

  const id = crypto.randomUUID();
  // 이번 요청의 서버 코드에서도 바로 읽히도록 요청 쿠키에도 넣는다
  request.cookies.set(COOKIE, id);
  const res = NextResponse.next({ request: { headers: request.headers } });
  res.cookies.set(COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|hanjum|five(?:/|$)|honey(?:/|$)|favicon.ico|robots.txt|sitemap.xml).*)"],
};
