import type { NextRequest } from "next/server";
import { handle } from "@/honey/server";

// 한 회사, 한 양봉장 시험판. 화면과 기능은 src/honey 에 있다.
export const GET = (req: NextRequest) => handle(req);
export const POST = (req: NextRequest) => handle(req);
