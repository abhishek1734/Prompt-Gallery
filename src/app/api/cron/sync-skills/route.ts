import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { runDailySkillsSync, type SyncOptions } from "@/lib/ingest/sync";

export const maxDuration = 60;

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawView = searchParams.get("view");
  const view: SyncOptions["view"] =
    rawView === "all-time" ||
    rawView === "trending" ||
    rawView === "hot" ||
    rawView === "all"
      ? rawView
      : "all";
  const page = Number(searchParams.get("page") || "1") || 1;
  const perPage = Number(searchParams.get("per_page") || "100") || 100;
  const includeDetail = searchParams.get("detail") !== "0";

  try {
    const result = await runDailySkillsSync({
      view,
      page,
      perPage,
      includeDetail,
    });
    revalidateTag("skills", "max");
    return NextResponse.json({ ok: true, view, page, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
