import type { NextRequest } from "next/server";
import { handle } from "@/dongnehwaga/env";

// 한점 전용 주소(hanjum.kr). next.config.ts의 rewrites가 이리로 보낸다.
export const GET = (req: NextRequest) => handle(req, true);
export const POST = (req: NextRequest) => handle(req, true);
