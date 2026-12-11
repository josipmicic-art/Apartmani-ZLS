import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

/** Trenutno prijavljeni korisnik i njegov profil (jednom po zahtjevu). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return { supabase, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  return { supabase, profile: (profile as Profile | null) };
});

export async function requireMember() {
  const s = await getSession();
  if (!s.profile) redirect("/prijava");
  if (s.profile.role === "pending") redirect("/bez-pristupa");
  return s as { supabase: typeof s.supabase; profile: Profile };
}

export async function requireOwner() {
  const s = await requireMember();
  if (s.profile.role !== "owner") redirect("/zadaci");
  return s;
}
