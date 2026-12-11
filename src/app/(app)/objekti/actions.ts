"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { uploadPhotos } from "@/lib/photos";
import { syncReservations } from "@/lib/rentlio";
import { createAdminClient } from "@/lib/supabase/admin";

export type State = { error?: string };

export async function saveProperty(id: string | null, _: State, form: FormData): Promise<State> {
  const { supabase } = await requireOwner();
  const row = {
    name: String(form.get("name") ?? "").trim(),
    location: String(form.get("location") ?? "").trim(),
    status_note: String(form.get("status_note") ?? "").trim(),
  };
  if (!row.name) return { error: "Upiši naziv objekta." };
  const { error } = id ? await supabase.from("properties").update(row).eq("id", id) : await supabase.from("properties").insert(row);
  if (error) return { error: error.message };
  revalidatePath("/objekti");
  redirect("/objekti");
}

export async function saveUnit(id: string | null, _: State, form: FormData): Promise<State> {
  const { supabase } = await requireOwner();
  const rentlio = String(form.get("rentlio_unit_id") ?? "").trim();
  const row = {
    property_id: String(form.get("property_id") ?? ""),
    name: String(form.get("name") ?? "").trim(),
    short_name: String(form.get("short_name") ?? "").trim(),
    area_m2: Number(String(form.get("area_m2") ?? "0").replace(",", ".")) || 0,
    max_guests: Number(form.get("max_guests") ?? 2) || 2,
    key_box_code: String(form.get("key_box_code") ?? "").trim(),
    wifi_name: String(form.get("wifi_name") ?? "").trim(),
    wifi_password: String(form.get("wifi_password") ?? "").trim(),
    notes: String(form.get("notes") ?? "").trim(),
    rentlio_unit_id: rentlio ? Number(rentlio) : null,
  };
  if (!row.name) return { error: "Upiši naziv apartmana." };
  if (!row.property_id) return { error: "Odaberi objekt." };
  let unitId = id;
  if (id) {
    const { error } = await supabase.from("units").update(row).eq("id", id);
    if (error) return { error: error.message.includes("rentlio_unit_id") ? "Ta Rentlio jedinica je već povezana s drugim apartmanom." : error.message };
  } else {
    const { data, error } = await supabase.from("units").insert(row).select("id").single();
    if (error || !data) return { error: error?.message ?? "Greška" };
    unitId = data.id;
  }
  try {
    const [path] = await uploadPhotos(supabase, `units/${unitId}`, form.getAll("photos") as File[]);
    if (path) await supabase.from("units").update({ photo_path: path }).eq("id", unitId!);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Fotografija nije spremljena." };
  }
  // nakon povezivanja odmah povuci rezervacije
  if (row.rentlio_unit_id) {
    await syncReservations(createAdminClient(), "manual");
  }
  revalidatePath("/objekti");
  redirect("/objekti");
}

export async function deleteUnit(id: string) {
  const { supabase } = await requireOwner();
  await supabase.from("units").delete().eq("id", id);
  revalidatePath("/objekti");
  redirect("/objekti");
}
