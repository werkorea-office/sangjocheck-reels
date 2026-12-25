import "server-only";
import { AwsClient } from "aws4fetch";
import { sql } from "@/lib/server/db";

// 사진 창고. Neon Object Storage(S3 방식)에 두고, 창고가 없거나 저장에 실패하면 Postgres 표(images)에 둔다.
// 읽을 때는 창고 → 표 순서로 찾으므로 어느 쪽에 있어도 보인다. 표에 남은 사진은 날마다 도는 정리 작업이 창고로 옮긴다
const E = process.env, END = (E.AWS_ENDPOINT_URL_S3 || "").replace(/\/$/, ""), BUCKET = E.HANJUM_BUCKET || "hanjum";
const REGION = /\b(?:us|eu|ap|sa|ca|me|af)-[a-z]+-\d\b/.exec(END)?.[0] || E.AWS_REGION || "us-east-1";
const s3 = END && E.AWS_ACCESS_KEY_ID && E.AWS_SECRET_ACCESS_KEY ? new AwsClient({ accessKeyId: E.AWS_ACCESS_KEY_ID, secretAccessKey: E.AWS_SECRET_ACCESS_KEY, region: REGION, service: "s3", retries: 2 }) : null;
const at = (key: string) => `${END}/${BUCKET}/${encodeURIComponent(key)}`;
const call = (url: string, init: RequestInit = {}) => s3!.fetch(url, { ...init, signal: AbortSignal.timeout(15_000), cache: "no-store" });

let made: Promise<unknown> | null = null;
const bucket = () => (made ??= call(`${END}/${BUCKET}`, { method: "PUT" }).then(async (r) => { if (!r.ok && r.status !== 409) throw new Error(`bucket ${r.status}`); await r.arrayBuffer(); }).catch((e) => { made = null; throw e; }));
async function putS3(key: string, data: Uint8Array, type: string) {
  const send = () => call(at(key), { method: "PUT", body: Buffer.from(data), headers: { "content-type": type } });
  let r = await send(); if (r.status === 404) { await r.arrayBuffer(); await bucket(); r = await send(); }
  await r.arrayBuffer(); if (!r.ok) throw new Error(`put ${r.status}`);
}
async function getS3(key: string) {
  const r = await call(at(key)); if (!r.ok) { await r.arrayBuffer(); if (r.status === 404) return null; throw new Error(`get ${r.status}`); }
  return { body: new Uint8Array(await r.arrayBuffer()), httpMetadata: { contentType: r.headers.get("content-type") || "image/jpeg" } };
}
export const IMAGES = {
  async put(key: string, data: Uint8Array, o: { httpMetadata: { contentType: string } }) {
    const type = o.httpMetadata.contentType;
    if (s3) try { return await putS3(key, data, type); } catch (e) { console.error("사진 창고 저장 실패, 표에 저장", e); }
    await sql`insert into dongnehwaga.images values (${key}, ${type}, ${Buffer.from(data)})`;
  },
  async get(key: string) {
    if (s3) try { const o = await getS3(key); if (o) return o; } catch (e) { console.error("사진 창고 읽기 실패", e); }
    const [r] = await sql`select type, data from dongnehwaga.images where key = ${key}`;
    return r ? { body: new Uint8Array(r.data), httpMetadata: { contentType: r.type as string } } : null;
  },
  async delete(key: string) {
    if (s3) try { const r = await call(at(key), { method: "DELETE" }); await r.arrayBuffer(); if (!r.ok && r.status !== 404) throw new Error(`delete ${r.status}`); } catch (e) { console.error("사진 창고 지우기 실패", key, e); }
    await sql`delete from dongnehwaga.images where key = ${key}`;
  },
};
// 표에 남은 사진을 창고로 옮긴다. 다시 읽어 똑같은지 본 뒤에만 표에서 지운다
export async function moveImages(max = 200) {
  if (!s3) return 0; let n = 0;
  for (const { key } of await sql`select key from dongnehwaga.images order by key limit ${max}`) {
    const [r] = await sql`select type, data from dongnehwaga.images where key = ${key}`; if (!r) continue;
    try { await putS3(key, r.data, r.type); const o = await getS3(key); if (!o || Buffer.compare(Buffer.from(o.body), r.data)) throw new Error("옮긴 사진이 다르다"); } catch (e) { console.error("사진 옮기기 실패", key, e); break; }
    await sql`delete from dongnehwaga.images where key = ${key}`; n++;
  }
  return n;
}
// 창고가 살아 있는지: 작은 파일을 넣고 읽고 지워 본다. 결과 말고는 아무것도 알리지 않는다
export async function storeOk() {
  if (!s3) return "none"; const key = `check-${Date.now()}`, b = new TextEncoder().encode(key);
  try { await putS3(key, b, "text/plain"); const o = await getS3(key), same = !!o && !Buffer.compare(Buffer.from(o.body), Buffer.from(b)); const r = await call(at(key), { method: "DELETE" }); await r.arrayBuffer(); return same && r.ok ? "ok" : "bad"; } catch (e) { return `fail: ${e instanceof Error ? e.message.slice(0, 40) : ""}`; }
}
