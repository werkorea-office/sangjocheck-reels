import "server-only";
import { cookies } from "next/headers";

export const DEVICE_COOKIE = "wid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** proxy.ts 가 발급한 기기 ID. 없거나 형식이 틀리면 null */
export async function getDeviceId(): Promise<string | null> {
  const v = (await cookies()).get(DEVICE_COOKIE)?.value;
  return v && UUID.test(v) ? v : null;
}

export function isUuid(v: string): boolean {
  return UUID.test(v);
}
