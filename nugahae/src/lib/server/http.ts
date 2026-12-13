import "server-only";
import { NextResponse } from "next/server";

export function fail(status: number, code: string, message: string) {
  return NextResponse.json({ code, message }, { status });
}
export const tooMany = () => fail(429, "RATE_LIMITED", "잠시 후 다시 시도해 주세요.");
export const noDevice = () => fail(400, "NO_DEVICE", "페이지를 새로 고친 뒤 다시 시도해 주세요.");
