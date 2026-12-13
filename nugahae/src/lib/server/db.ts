import "server-only";
import postgres from "postgres";

// 서버 전용 DB 연결. Supabase 연결 풀러(트랜잭션 모드, 6543)를 쓰므로 prepare 비활성화.
// 연결은 처음 실제로 쿼리할 때 만든다 — 빌드 단계(환경변수 없음)에서 모듈을 불러와도 멈추지 않게.
type Sql = ReturnType<typeof postgres>;
declare global {
  var __nugahaeSql: Sql | undefined;
}

function real(): Sql {
  if (globalThis.__nugahaeSql) return globalThis.__nugahaeSql;
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL 환경변수가 없습니다.");
  const s = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connection: { search_path: "nugahae,public" } });
  globalThis.__nugahaeSql = s;
  return s;
}

export const sql: Sql = new Proxy(function () {} as unknown as Sql, {
  apply: (_t, _this, args) => Reflect.apply(real() as unknown as (...a: unknown[]) => unknown, undefined, args),
  get: (_t, prop) => {
    const s = real();
    const v = Reflect.get(s, prop, s);
    return typeof v === "function" ? v.bind(s) : v;
  },
});
