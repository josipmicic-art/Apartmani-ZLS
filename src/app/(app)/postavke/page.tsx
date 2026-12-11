import { siteUrl } from "@/lib/site";
import { requireOwner } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { Header } from "@/components/Header";
import { SubmitButton } from "@/components/SubmitButton";
import { hr } from "@/i18n/hr";
import { signOut } from "@/app/prijava/actions";
import { runSync, setRole } from "./actions";
import { AddMemberForm, RentlioCheck, SettingsForm } from "./forms";
import { PasswordForm } from "@/components/PasswordForm";
import type { Profile } from "@/lib/types";

export default async function Postavke() {
  const { supabase, profile } = await requireOwner();
  const [settings, peopleRes, logRes, unlinkedRes] = await Promise.all([
    getSettings(supabase),
    supabase.from("profiles").select("*").order("created_at"),
    supabase.from("sync_log").select("*").order("created_at", { ascending: false }).limit(5),
    supabase.from("reservations").select("id", { count: "exact", head: true }).is("unit_id", null),
  ]);
  const people = (peopleRes.data ?? []) as Profile[];
  const logs = (logRes.data ?? []) as { id: number; source: string; ok: boolean; message: string; created_at: string }[];
  const site = siteUrl();
  const keySet = Boolean(process.env.RENTLIO_API_KEY);
  const fmt = (ts: string) => new Intl.DateTimeFormat("hr-HR", { timeZone: "Europe/Zagreb", dateStyle: "short", timeStyle: "short" }).format(new Date(ts));

  return (
    <>
      <Header back="/objekti" title="Postavke" />
      <main className="px-5 pb-6 flex flex-col gap-7">
        <section className="flex flex-col gap-3">
          <h2 className="h-section">Čišćenje</h2>
          <SettingsForm settings={settings} />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="h-section">Korisnici</h2>
          {people.map((p) => (
            <div key={p.id} className="card flex flex-col gap-2">
              <div className="flex justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-medium">{p.full_name || p.email}</span>
                  <span className="text-[13px] text-muted">{p.email}</span>
                </span>
                <span className="text-[13px] text-muted">{hr.role[p.role]}</span>
              </div>
              {p.id !== profile.id && (
                <div className="flex gap-2 flex-wrap">
                  {(["owner", "cleaner", "pending"] as const).filter((r) => r !== p.role).map((r) => (
                    <form key={r} action={setRole.bind(null, p.id, r)}>
                      <SubmitButton className="chip">{r === "pending" ? "Ukloni pristup" : `Postavi: ${hr.role[r]}`}</SubmitButton>
                    </form>
                  ))}
                </div>
              )}
            </div>
          ))}
          <AddMemberForm />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="h-section">Rentlio</h2>
          <div className="card text-sm flex flex-col gap-1.5">
            <span>API ključ: {keySet ? <b>postavljen</b> : <b className="text-rust">nije postavljen</b>}</span>
            {(unlinkedRes.count ?? 0) > 0 && (
              <span className="text-rust">{unlinkedRes.count} rezervacija nije povezano s apartmanom. Poveži Rentlio jedinice u Objektima.</span>
            )}
            {site && <span className="text-muted break-all">Webhook adresa: {site}/api/rentlio/webhook</span>}
          </div>
          <RentlioCheck />
          <form action={runSync}><SubmitButton className="btn-outline w-full" pendingText="Sinkroniziram…">Sinkroniziraj sada</SubmitButton></form>
          {logs.map((l) => (
            <div key={l.id} className="text-[13px] flex gap-2">
              <span className={l.ok ? "text-sage" : "text-rust"}>{l.ok ? "✓" : "✕"}</span>
              <span className="text-muted">{fmt(l.created_at)} · {l.source}</span>
              <span className="flex-1">{l.message}</span>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="h-section">Moj račun</h2>
          <PasswordForm />
          <form action={signOut}><SubmitButton className="btn-outline w-full">Odjava</SubmitButton></form>
        </section>
      </main>
    </>
  );
}
