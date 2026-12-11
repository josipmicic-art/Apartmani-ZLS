import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { rentlioDiagnostics } from "@/lib/rentlio";

export const dynamic = "force-dynamic";

/** Dijagnostika veze s Rentliom (samo za vlasnike). Ne vraća osobne podatke. */
export async function GET(request: Request) {
  const kljuc = new URL(request.url).searchParams.get("kljuc");
  const bySecret = Boolean(process.env.CRON_SECRET) && kljuc === process.env.CRON_SECRET;
  const { profile } = bySecret ? { profile: null } : await getSession();
  if (!bySecret && profile?.role !== "owner") return NextResponse.json({ error: "samo za vlasnike" }, { status: 403 });
  try {
    return new NextResponse(await rentlioDiagnostics(), { headers: { "content-type": "text/plain; charset=utf-8" } });
  } catch (e) {
    return new NextResponse("GREŠKA: " + (e instanceof Error ? e.message : String(e)), { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
