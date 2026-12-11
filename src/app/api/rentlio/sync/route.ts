import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncReservations } from "@/lib/rentlio";

/** Dnevna sinkronizacija (Vercel Cron). Vercel šalje "Authorization: Bearer <CRON_SECRET>". */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await syncReservations(createAdminClient(), "cron");
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
