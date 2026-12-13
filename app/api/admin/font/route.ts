import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { isFontKey } from "@/lib/font-options";
import { parseJson } from "@/lib/parseJson";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const settings = await prisma.siteSettings.findUnique({
    where: { id: "singleton" },
  });
  const fontKey = isFontKey(settings?.fontKey) ? settings.fontKey : "default";
  return NextResponse.json({ fontKey });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;
  const parsed = await parseJson(req);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  if (!isFontKey(body?.fontKey)) {
    return NextResponse.json({ error: "Fonte inválida" }, { status: 400 });
  }
  await prisma.siteSettings.upsert({
    where: { id: "singleton" },
    update: { fontKey: body.fontKey },
    create: { id: "singleton", fontKey: body.fontKey },
  });
  revalidateTag("site-settings", { expire: 0 });
  return NextResponse.json({ ok: true });
}
