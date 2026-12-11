"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember, requireOwner } from "@/lib/auth";
import { uploadPhotos } from "@/lib/photos";

export type FormState = { error?: string };

function fields(form: FormData) {
  const num = String(form.get("estimate_eur") ?? "").replace(",", ".").trim();
  const act = String(form.get("actual_eur") ?? "").replace(",", ".").trim();
  return {
    unit_id: String(form.get("unit_id") ?? ""),
    title: String(form.get("title") ?? "").trim(),
    room: String(form.get("room") ?? "").trim(),
    kind: String(form.get("kind") ?? "popravak"),
    priority: String(form.get("priority") ?? "prije_sezone"),
    description: String(form.get("description") ?? "").trim(),
    estimate_eur: num ? Number(num) : null,
    actual_eur: act ? Number(act) : null,
    due_date: String(form.get("due_date") ?? "") || null,
    assignee: String(form.get("assignee") ?? "").trim(),
  };
}

export async function createItem(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, profile } = await requireMember();
  const f = fields(form);
  if (!f.title) return { error: "Upiši naslov." };
  if (!f.unit_id) return { error: "Odaberi apartman." };
  if (f.estimate_eur != null && Number.isNaN(f.estimate_eur)) return { error: "Procjena mora biti broj." };
  if (f.actual_eur != null && Number.isNaN(f.actual_eur)) return { error: "Stvarni trošak mora biti broj." };
  const { data, error } = await supabase
    .from("maintenance_items")
    .insert({ ...f, created_by: profile.id })
    .select("id")
    .single();
  if (error || !data) return { error: "Spremanje nije uspjelo: " + (error?.message ?? "") };
  try {
    const paths = await uploadPhotos(supabase, `items/${data.id}`, form.getAll("photos") as File[]);
    if (paths.length) {
      await supabase.from("item_photos").insert(paths.map((path) => ({ item_id: data.id, path, phase: "prije", created_by: profile.id })));
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Fotografija nije spremljena." };
  }
  revalidatePath("/odrzavanje");
  redirect(profile.role === "owner" ? `/odrzavanje/${data.id}` : "/zadaci?prijavljeno=1");
}

export async function updateItem(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireOwner();
  const f = fields(form);
  if (!f.title) return { error: "Upiši naslov." };
  if (f.actual_eur != null && Number.isNaN(f.actual_eur)) return { error: "Stvarni trošak mora biti broj." };
  const { error } = await supabase.from("maintenance_items").update(f).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/odrzavanje/${id}`);
  redirect(`/odrzavanje/${id}`);
}

export async function setItemStatus(id: string, status: "otvoreno" | "u_tijeku" | "rijeseno") {
  const { supabase } = await requireOwner();
  await supabase.from("maintenance_items")
    .update({ status, resolved_at: status === "rijeseno" ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePath(`/odrzavanje/${id}`);
  revalidatePath("/odrzavanje");
}

export async function resolveWithCost(id: string, form: FormData) {
  const { supabase } = await requireOwner();
  const act = String(form.get("actual_eur") ?? "").replace(",", ".").trim();
  const actual = act ? Number(act) : null;
  await supabase.from("maintenance_items").update({
    status: "rijeseno", resolved_at: new Date().toISOString(),
    ...(actual != null && !Number.isNaN(actual) ? { actual_eur: actual } : {}),
  }).eq("id", id);
  revalidatePath(`/odrzavanje/${id}`);
  revalidatePath("/odrzavanje");
}

export async function deleteItem(id: string) {
  const { supabase } = await requireOwner();
  const { data: photos } = await supabase.from("item_photos").select("path").eq("item_id", id);
  if (photos?.length) await supabase.storage.from("photos").remove(photos.map((p) => p.path));
  await supabase.from("maintenance_items").delete().eq("id", id);
  revalidatePath("/odrzavanje");
  redirect("/odrzavanje");
}

export async function addPhotos(id: string, form: FormData) {
  const { supabase, profile } = await requireMember();
  const phase = form.get("phase") === "poslije" ? "poslije" : "prije";
  const paths = await uploadPhotos(supabase, `items/${id}`, form.getAll("photos") as File[]);
  if (paths.length) {
    await supabase.from("item_photos").insert(paths.map((path) => ({ item_id: id, path, phase, created_by: profile.id })));
  }
  revalidatePath(`/odrzavanje/${id}`);
}

export async function addComment(id: string, form: FormData) {
  const { supabase, profile } = await requireMember();
  const body = String(form.get("body") ?? "").trim();
  if (!body) return;
  await supabase.from("item_comments").insert({ item_id: id, author_id: profile.id, body });
  revalidatePath(`/odrzavanje/${id}`);
}
