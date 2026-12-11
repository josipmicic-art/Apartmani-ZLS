"use server";
import { revalidatePath } from "next/cache";
import { requireMember, requireOwner } from "@/lib/auth";

/** Servis ili vlasnik prijavljuje što nedostaje u apartmanu. */
export async function reportSupplies(unitId: string | null, form: FormData) {
  const { supabase, profile } = await requireMember();
  const unit = unitId ?? String(form.get("unit_id") ?? "");
  if (!unit) return;
  const items = [
    ...form.getAll("item").map(String),
    ...String(form.get("other") ?? "").split(",").map((s) => s.trim()),
  ].filter(Boolean);
  if (!items.length) return;
  const { data: open } = await supabase.from("supply_requests").select("item").eq("unit_id", unit).eq("status", "nedostaje");
  const already = new Set((open ?? []).map((r: { item: string }) => r.item.toLowerCase()));
  const rows = [...new Set(items)].filter((i) => !already.has(i.toLowerCase()))
    .map((item) => ({ unit_id: unit, item, created_by: profile.id }));
  if (rows.length) await supabase.from("supply_requests").insert(rows);
  revalidatePath("/nabava");
  revalidatePath("/zadaci");
  revalidatePath("/");
}

export async function markBought(ids: string[]) {
  const { supabase } = await requireOwner();
  if (!ids.length) return;
  await supabase.from("supply_requests").update({ status: "kupljeno", resolved_at: new Date().toISOString() }).in("id", ids);
  revalidatePath("/nabava");
  revalidatePath("/");
}

export async function deleteSupply(id: string) {
  const { supabase } = await requireOwner();
  await supabase.from("supply_requests").delete().eq("id", id);
  revalidatePath("/nabava");
}
