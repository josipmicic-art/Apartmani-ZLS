import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Property, Unit } from "./types";

export async function getUnits(db: SupabaseClient): Promise<Unit[]> {
  const { data } = await db.from("units").select("*").order("sort").order("name");
  return (data ?? []) as Unit[];
}

export async function getProperties(db: SupabaseClient): Promise<Property[]> {
  const { data } = await db.from("properties").select("*").order("sort").order("name");
  return (data ?? []) as Property[];
}

export async function getSettings(db: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await db.from("settings").select("key, value");
  return Object.fromEntries((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
}

export function unitMap(units: Unit[]) {
  return new Map(units.map((u) => [u.id, u]));
}

export function lines(value: string | undefined): string[] {
  return (value ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
}
