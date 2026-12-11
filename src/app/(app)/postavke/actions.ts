"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { rentlioDiagnostics, syncReservations } from "@/lib/rentlio";

export type State = { error?: string; ok?: string };

export async function saveSettings(_: State, form: FormData): Promise<State> {
  const { supabase } = await requireOwner();
  const rows = ["cleaning_price_per_m2", "cleaning_whatsapp", "checkout_time", "checkin_time", "cleaning_checklist", "supply_items"].map((key) => ({
    key, value: String(form.get(key) ?? "").trim(),
  }));
  const { error } = await supabase.from("settings").upsert(rows);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Spremljeno." };
}

export async function addMember(_: State, form: FormData): Promise<State> {
  await requireOwner();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const full_name = String(form.get("full_name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = form.get("role") === "owner" ? "owner" : "cleaner";
  if (!email.includes("@")) return { error: "Upiši ispravnu e-mail adresu." };
  if (password.length < 8) return { error: "Lozinka mora imati barem 8 znakova." };
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, role } });
  if (error) {
    if (/already/i.test(error.message)) {
      const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
      if (!existing) return { error: error.message };
      await admin.auth.admin.updateUserById(existing.id, { password });
      const { error: e2 } = await admin.from("profiles").update({ role, full_name }).eq("id", existing.id);
      if (e2) return { error: e2.message };
    } else return { error: error.message };
  }
  revalidatePath("/postavke");
  return { ok: `${full_name || email} je dodan. Pošalji mu/joj adresu aplikacije, e-mail i lozinku (npr. na WhatsApp).` };
}

export async function setRole(id: string, role: "owner" | "cleaner" | "pending") {
  const { profile } = await requireOwner();
  if (id === profile.id) return; // vlasnik ne može sam sebi oduzeti pristup
  await createAdminClient().from("profiles").update({ role }).eq("id", id);
  revalidatePath("/postavke");
}

export async function runSync() {
  await requireOwner();
  await syncReservations(createAdminClient(), "manual");
  revalidatePath("/", "layout");
}


export async function checkRentlio(): Promise<State> {
  await requireOwner();
  try {
    return { ok: await rentlioDiagnostics() };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
