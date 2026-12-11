import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function uploadPhotos(db: SupabaseClient, folder: string, files: File[]): Promise<string[]> {
  const paths: string[] = [];
  for (const f of files) {
    if (!f || typeof f === "string" || f.size === 0) continue;
    const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from("photos").upload(path, f, { contentType: f.type || "image/jpeg" });
    if (error) throw new Error("Spremanje fotografije nije uspjelo: " + error.message);
    paths.push(path);
  }
  return paths;
}

export async function signedUrls(db: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data } = await db.storage.from("photos").createSignedUrls(unique, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]));
}
