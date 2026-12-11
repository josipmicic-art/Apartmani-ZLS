import { requireOwner } from "@/lib/auth";
import { getSettings, getUnits, lines, unitMap } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { Header } from "@/components/Header";
import { SubmitButton } from "@/components/SubmitButton";
import { SupplyForm } from "@/components/SupplyForm";
import { deleteSupply, markBought, reportSupplies } from "./actions";
import type { SupplyRequest } from "@/lib/types";

export default async function Nabava() {
  const { supabase } = await requireOwner();
  const [units, settings, openRes, doneRes] = await Promise.all([
    getUnits(supabase),
    getSettings(supabase),
    supabase.from("supply_requests").select("*").eq("status", "nedostaje").order("created_at"),
    supabase.from("supply_requests").select("*").eq("status", "kupljeno").order("resolved_at", { ascending: false }).limit(10),
  ]);
  const um = unitMap(units);
  const open = (openRes.data ?? []) as SupplyRequest[];
  const done = (doneRes.data ?? []) as SupplyRequest[];
  const byUnit = units.map((u) => ({ unit: u, rows: open.filter((r) => r.unit_id === u.id) })).filter((g) => g.rows.length);

  // ukupni popis za kupnju (isti artikl u više apartmana = jedna stavka)
  const shopping = new Map<string, number>();
  open.forEach((r) => shopping.set(r.item, (shopping.get(r.item) ?? 0) + 1));

  return (
    <>
      <Header back="/ciscenje" kicker="Potrošni materijal" title="Nabava" />
      <main className="px-5 pb-6 flex flex-col gap-5">
        {open.length === 0 && <p className="text-sm text-muted m-0">Ništa ne nedostaje. 👌</p>}

        {shopping.size > 0 && (
          <section className="card flex flex-col gap-2">
            <h2 className="h-section">Popis za kupnju</h2>
            <ul className="m-0 pl-5 text-[15px] leading-relaxed">
              {[...shopping.entries()].map(([item, n]) => <li key={item}>{item}{n > 1 ? ` × ${n}` : ""}</li>)}
            </ul>
            <form action={markBought.bind(null, open.map((r) => r.id))}>
              <SubmitButton className="btn-primary w-full" pendingText="Spremam…">Sve kupljeno</SubmitButton>
            </form>
          </section>
        )}

        {byUnit.map(({ unit, rows }) => (
          <section key={unit.id} className="flex flex-col gap-2">
            <h2 className="h-section">{unit.name}</h2>
            {rows.map((r) => (
              <div key={r.id} className="bg-white border border-line px-4 py-2.5 flex items-center gap-3">
                <span className="flex-1 text-[15px]">{r.item}</span>
                <span className="text-xs text-muted">{shortDate(r.created_at.slice(0, 10))}</span>
                <form action={markBought.bind(null, [r.id])}><SubmitButton className="chip" pendingText="…">Kupljeno</SubmitButton></form>
                <form action={deleteSupply.bind(null, r.id)}><SubmitButton className="text-xs text-muted underline" pendingText="…">Ukloni</SubmitButton></form>
              </div>
            ))}
          </section>
        ))}

        <details className="bg-white border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold text-olive-dark">Dodaj ručno</summary>
          <div className="pt-3">
            <SupplyForm action={reportSupplies.bind(null, null)} catalog={lines(settings.supply_items)}
              units={units.map((u) => ({ id: u.id, name: u.name }))} />
          </div>
        </details>

        {done.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <h2 className="h-section">Nedavno kupljeno</h2>
            {done.map((r) => (
              <div key={r.id} className="text-sm text-muted flex justify-between">
                <span>{r.item} · {um.get(r.unit_id)?.short_name || um.get(r.unit_id)?.name}</span>
                <span>{r.resolved_at ? shortDate(r.resolved_at.slice(0, 10)) : ""}</span>
              </div>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
