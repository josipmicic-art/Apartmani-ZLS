import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import type { Profile } from "./types";

/** Trenutno prijavljeni korisnik i njegov profil (jednom po zahtjevu). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { supabase, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  if (profile) return { supabase, profile: profile as Profile };
  // Korisnik napravljen prije pokretanja SQL-a nema profil: napravi ga (prvi korisnik = vlasnik).
  try {
    const admin = createAdminClient();
    const { count } = await admin.from("profiles").select("id", { count: "exact", head: true });
    const email = String(data.claims.email ?? "");
    const { data: created } = await admin
      .from("profiles")
      .upsert({ id: uid, email, role: (count ?? 0) === 0 ? "owner" : "pending" }, { onConflict: "id" })
      .select("*")
      .single();
    return { supabase, profile: (created as Profile | null) };
  } catch {
    return { supabase, profile: null as Profile | null };
  }
});

export async function requireMember() {
  const s = await getSession();
  if (!s.profile) redirect("/bez-pristupa");
  if (s.profile.role === "pending") redirect("/bez-pristupa");
  return s as { supabase: typeof s.supabase; profile: Profile };
}

export async function requireOwner() {
  const s = await requireMember();
  if (s.profile.role !== "owner") redirect("/zadaci");
  return s;
}
