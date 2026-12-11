"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember, requireOwner } from "@/lib/auth";
import { zagrebDateTime } from "@/lib/dates";

export async function setCleaningStatus(id: string, status: "confirmed" | "in_progress" | "done", form?: FormData) {
  const { supabase } = await requireMember();
  const cleaner = String(form?.get("cleaner_name") ?? "").trim();
  const { error } = await supabase.rpc("cleaning_set_status", { p_id: id, p_status: status, p_cleaner: cleaner || null });
  if (error) throw new Error(error.message);
  revalidatePath("/zadaci");
  revalidatePath("/ciscenje");
  revalidatePath("/");
}

export async function cancelCleaning(id: string) {
  const { supabase } = await requireOwner();
  await supabase.from("cleanings").update({ status: "canceled" }).eq("id", id);
  revalidatePath("/ciscenje");
}

export async function createManualCleaning(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const { supabase } = await requireOwner();
  const unit_id = String(form.get("unit_id") ?? "");
  const date = String(form.get("date") ?? "");
  const from = String(form.get("from") ?? "10:00");
  const note = String(form.get("note") ?? "").trim();
  if (!unit_id || !date) return { error: "Odaberi apartman i datum." };
  const { data: unit } = await supabase.from("units").select("area_m2").eq("id", unit_id).single();
  const { error } = await supabase.from("cleanings").insert({
    unit_id, date, note, window_start: zagrebDateTime(date, from).toISOString(), area_m2: unit?.area_m2 ?? 0,
  });
  if (error) return { error: error.message };
  revalidatePath("/ciscenje");
  redirect("/ciscenje");
}

export async function saveChecklist(id: string, items: string[]) {
  const { supabase } = await requireMember();
  await supabase.rpc("cleaning_set_checklist", { p_id: id, p_items: items });
  revalidatePath("/ciscenje");
}

export async function addCleaningPhotos(id: string, form: FormData) {
  const { supabase, profile } = await requireMember();
  const { uploadPhotos } = await import("@/lib/photos");
  const paths = await uploadPhotos(supabase, `cleanings/${id}`, form.getAll("photos") as File[]);
  if (paths.length) {
    await supabase.from("cleaning_photos").insert(paths.map((path) => ({ cleaning_id: id, path, created_by: profile.id })));
  }
  revalidatePath("/zadaci");
  revalidatePath(`/ciscenje/${id}`);
}
