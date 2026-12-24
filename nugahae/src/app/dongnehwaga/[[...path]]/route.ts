import type { NextRequest } from "next/server";
import { handle } from "@/dongnehwaga/env";

// 동네화가 시험판. 화면과 기능은 src/dongnehwaga 에 있다.
export const GET = (req: NextRequest) => handle(req);
export const POST = (req: NextRequest) => handle(req);
