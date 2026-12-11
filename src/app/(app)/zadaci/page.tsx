import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getUnits, unitMap } from "@/lib/data";
import { addDays, shortDate, timeOf, todayISO, weekdayLong } from "@/lib/dates";
import { Badge, cleaningTone } from "@/components/Badge";
import { HeroHeader } from "@/components/Header";
import { IconAlert } from "@/components/Icons";
import { SubmitButton } from "@/components/SubmitButton";
import { hr, guests } from "@/i18n/hr";
import { setCleaningStatus } from "../ciscenje/actions";
import { signOut } from "@/app/prijava/actions";
import { PasswordForm } from "@/components/PasswordForm";
import type { Cleaning } from "@/lib/types";

function windowText(c: Cleaning) {
  const from = `Od ${timeOf(c.window_start)}`;
  if (!c.window_end || !c.next_arrival) return `${from} · idući gost još nije rezerviran`;
  const when = c.next_arrival === c.date ? "" : c.next_arrival === addDays(c.date, 1) ? "sutra " : `${shortDate(c.next_arrival)} `;
  return `${from} do ${when}${timeOf(c.window_end)}`;
}

export default async function Zadaci({ searchParams }: { searchParams: Promise<{ prijavljeno?: string }> }) {
  const { supabase, profile } = await requireMember();
  const { prijavljeno } = await searchParams;
  const today = todayISO();
  const [units, res] = await Promise.all([
    getUnits(supabase),
    supabase.from("cleanings").select("*").gte("date", today).lt("date", addDays(today, 15))
      .neq("status", "canceled").order("window_start"),
  ]);
  const um = unitMap(units);
  const all = (res.data ?? []) as Cleaning[];
  const todays = all.filter((c) => c.date === today);
  const later = all.filter((c) => c.date !== today && c.status !== "done");
  const byDay = new Map<string, Cleaning[]>();
  later.forEach((c) => byDay.set(c.date, [...(byDay.get(c.date) ?? []), c]));

  const label = (c: Cleaning) => (c.status === "scheduled" ? "Novo" : hr.cleaningStatus[c.status]);

  return (
    <>
      <HeroHeader kicker={profile.role === "owner" ? "Pregled za servis" : "Servis za čišćenje"} title="Moji zadaci" />
      <main className="px-5 pt-5 flex flex-col gap-3">
        {prijavljeno && <p role="status" className="bg-sage-bg text-sage text-sm px-3 py-2 m-0">Hvala! Problem je prijavljen vlasnicima.</p>}

        <h2 className="h-section">Danas · {weekdayLong(today).toLowerCase()} {shortDate(today)}</h2>
        {todays.length === 0 && <p className="text-sm text-muted m-0">Danas nema čišćenja.</p>}
        {todays.map((c) => {
          const u = um.get(c.unit_id);
          return (
            <div key={c.id} className="bg-white border border-line p-4 flex flex-col gap-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-serif text-[22px]">{u?.name}</span>
                <Badge tone={cleaningTone[c.status]}>{label(c)}</Badge>
              </div>
              <div className="flex flex-col gap-1 text-[15px]">
                <span>{windowText(c)}</span>
                {c.next_arrival && <span className="text-muted">Pripremiti za {guests(c.next_adults, c.next_children)}</span>}
                <span className="text-muted">{Number(c.area_m2)} m²{u?.key_box_code ? " · ključ u kutiji" : ""}</span>
                {c.note && <span className="text-muted">{c.note}</span>}
              </div>
              {u?.key_box_code && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-olive-dark min-h-[32px]">Prikaži šifru kutije za ključ</summary>
                  <span className="font-serif text-2xl tracking-[4px]">{u.key_box_code}</span>
                </details>
              )}
              {c.status === "scheduled" && (
                <form action={setCleaningStatus.bind(null, c.id, "confirmed")}>
                  <SubmitButton className="btn-outline w-full min-h-[52px] text-base">Potvrdi zadatak</SubmitButton>
                </form>
              )}
              {c.status === "confirmed" && (
                <form action={setCleaningStatus.bind(null, c.id, "in_progress")} className="flex flex-col gap-2.5">
                  <label className="label">Tko čisti
                    <input name="cleaner_name" defaultValue={c.cleaner_name} className="field" required />
                  </label>
                  <SubmitButton className="btn-primary min-h-[52px] text-base">Počni čišćenje</SubmitButton>
                </form>
              )}
              {c.status === "in_progress" && (
                <form action={setCleaningStatus.bind(null, c.id, "done")}>
                  <SubmitButton className="btn-primary w-full min-h-[52px] text-base">Završi čišćenje</SubmitButton>
                </form>
              )}
              {c.status === "done" && <p className="text-sm text-sage m-0">Završeno u {timeOf(c.done_at)}{c.cleaner_name ? ` · ${c.cleaner_name}` : ""}</p>}
            </div>
          );
        })}

        {[...byDay.entries()].map(([day, cs]) => (
          <section key={day} className="flex flex-col gap-2.5">
            <h2 className="h-section mt-2">{weekdayLong(day)} {shortDate(day)}</h2>
            {cs.map((c) => (
              <div key={c.id} className="bg-white border border-line px-4 py-3.5 flex flex-col gap-2">
                <div className="flex justify-between items-center text-[15px] gap-2">
                  <span>{um.get(c.unit_id)?.name}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-muted">od {timeOf(c.window_start)}</span>
                    <Badge tone={cleaningTone[c.status]}>{label(c)}</Badge>
                  </span>
                </div>
                {c.status === "scheduled" && (
                  <form action={setCleaningStatus.bind(null, c.id, "confirmed")}>
                    <SubmitButton className="btn-outline w-full min-h-[44px] text-sm">Potvrdi zadatak</SubmitButton>
                  </form>
                )}
              </div>
            ))}
          </section>
        ))}

        <Link href="/odrzavanje/nova" className="btn-danger mt-3"><IconAlert /> Prijavi problem</Link>
        {profile.role !== "owner" && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-muted min-h-[44px]">Moj račun</summary>
            <div className="flex flex-col gap-3 pt-2">
              <PasswordForm />
              <form action={signOut}><SubmitButton className="btn-outline w-full">Odjava</SubmitButton></form>
            </div>
          </details>
        )}
      </main>
    </>
  );
}
