import type { NextRequest } from "next/server";
import { handle } from "@/fiveseconds/server";

// 파이브세컨즈 시험판. 화면과 기능은 src/fiveseconds 에 있다.
export const GET = (req: NextRequest) => handle(req);
export const POST = (req: NextRequest) => handle(req);
