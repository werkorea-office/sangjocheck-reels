import { prisma } from "@/lib/prisma";
import { createHash } from "crypto";

// 업체 이름이 찍힌 부고장 — 업체 전용 링크(/bugo?v=코드)로 만든 부고장에만 "장례 진행: ○○" 표시
const SECRET = process.env.VENDOR_LINK_SECRET || process.env.DATABASE_URL || "sangjocheck";
export const vendorKey = (id) => createHash("sha256").update(`${SECRET}:vb:${id}`).digest("base64url").slice(0, 12);
export const vendorCode = (id) => `${id}.${vendorKey(id)}`;

let ready = false;
async function ensure() {
  if (ready) return;
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS bugo_vendor (bugo_id TEXT PRIMARY KEY, vendor_id INT NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  ready = true;
}
export async function attachVendor(bugoId, code) {
  try {
    const [a, k] = String(code || "").split(".");
    const n = Number(a);
    if (!n || k !== vendorKey(n)) return;
    const [v] = await prisma.$queryRawUnsafe("SELECT id FROM qe_vendor WHERE id=$1 AND active=true", n);
    if (!v) return;
    await ensure();
    await prisma.$executeRawUnsafe("INSERT INTO bugo_vendor (bugo_id, vendor_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", bugoId, n);
  } catch {}
}
export async function vendorOfBugo(bugoId) {
  try {
    await ensure();
    const [r] = await prisma.$queryRawUnsafe("SELECT v.id, v.data->>'name' AS name, v.data->>'phone' AS phone FROM bugo_vendor b JOIN qe_vendor v ON v.id=b.vendor_id WHERE b.bugo_id=$1 AND v.active=true", bugoId);
    return r || null;
  } catch { return null; }
}
export async function vendorName(code) {
  try {
    const [a, k] = String(code || "").split(".");
    const n = Number(a);
    if (!n || k !== vendorKey(n)) return null;
    const [v] = await prisma.$queryRawUnsafe("SELECT data->>'name' AS name FROM qe_vendor WHERE id=$1 AND active=true", n);
    return v?.name || null;
  } catch { return null; }
}
