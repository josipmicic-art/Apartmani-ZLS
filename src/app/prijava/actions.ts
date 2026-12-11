"use server";
import { siteUrl } from "@/lib/site";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type LoginState = { step: "email" | "code"; email: string; error?: string; info?: string };

async function noUsersYet(): Promise<boolean> {
  try {
    const { count } = await createAdminClient().from("profiles").select("id", { count: "exact", head: true });
    return (count ?? 0) === 0;
  } catch {
    return false;
  }
}

export async function sendCode(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return { step: "email", email, error: "Upiši ispravnu e-mail adresu." };
  const supabase = await createClient();
  const site = siteUrl();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Novi računi nastaju samo kad ih doda vlasnik. Iznimka: prvi korisnik postaje vlasnik.
      shouldCreateUser: await noUsersYet(),
      emailRedirectTo: site ? `${site}/auth/confirm` : undefined,
    },
  });
  if (error) {
    const notAllowed = /signups not allowed|not found|otp_disabled/i.test(error.message);
    return {
      step: "email",
      email,
      error: notAllowed
        ? "Ova adresa nema pristup. Zamoli vlasnika da te doda u aplikaciju."
        : "Slanje nije uspjelo: " + error.message,
    };
  }
  return { step: "code", email, info: "Poslali smo ti e-mail. Upiši kod iz poruke ili klikni poveznicu." };
}

export async function signInPassword(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const m = error.message;
    const msg = /invalid login credentials/i.test(m)
      ? "Pogrešan e-mail ili lozinka."
      : /email not confirmed/i.test(m)
        ? "E-mail nije potvrđen. U Supabaseu otvori korisnika i potvrdi ga (Confirm email)."
        : /invalid api key|no api key|jwt|apikey/i.test(m)
          ? "Aplikacija ne može spojiti na Supabase: provjeri ključeve na Vercelu."
          : `Prijava nije uspjela: ${m}`;
    return { step: "email", email, error: `${msg} [${m}]` };
  }
  redirect("/");
}

export async function verifyCode(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "");
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, error: "Kod nije ispravan ili je istekao." };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/prijava");
}

export async function changePassword(_: { error?: string; ok?: string }, form: FormData): Promise<{ error?: string; ok?: string }> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Lozinka mora imati barem 8 znakova." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { ok: "Lozinka je promijenjena." };
}
