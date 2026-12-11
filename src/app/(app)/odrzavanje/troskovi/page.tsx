import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getUnits } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { eur } from "@/lib/format";
import { Header } from "@/components/Header";
import { hr } from "@/i18n/hr";
import type { MaintenanceItem } from "@/lib/types";

/** Sezona stavke: godina rješavanja, inače roka, inače prijave. */
const seasonOf = (i: MaintenanceItem) => Number((i.resolved_at ?? i.due_date ?? i.created_at).slice(0, 4));

export default async function Troskovi({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { supabase } = await requireOwner();
  const { s } = await searchParams;
  const [units, res] = await Promise.all([getUnits(supabase), supabase.from("maintenance_items").select("*")]);
  const all = (res.data ?? []) as MaintenanceItem[];
  const seasons = [...new Set([...all.map(seasonOf), new Date().getFullYear()])].sort((a, b) => b - a);
  const season = Number(s) || seasons[0];
  const items = all.filter((i) => seasonOf(i) === season);

  const sum = (list: MaintenanceItem[], k: "estimate_eur" | "actual_eur") => list.reduce((t, i) => t + (Number(i[k]) || 0), 0);
  const rows = units.map((u) => {
    const list = items.filter((i) => i.unit_id === u.id);
    const open = list.filter((i) => i.status !== "rijeseno");
    return { name: u.short_name || u.name, count: list.length, planned: sum(open, "estimate_eur"), spent: sum(list, "actual_eur") };
  }).filter((r) => r.count);
  const byKind = Object.entries(hr.kind).map(([k, label]) => ({
    label, spent: sum(items.filter((i) => i.kind === k), "actual_eur"),
  })).filter((r) => r.spent);
  const paid = items.filter((i) => i.actual_eur != null).sort((a, b) => Number(b.actual_eur) - Number(a.actual_eur));
  const totalSpent = sum(items, "actual_eur");
  const totalPlanned = sum(items.filter((i) => i.status !== "rijeseno"), "estimate_eur");
  const unitName = new Map(units.map((u) => [u.id, u.name]));

  return (
    <>
      <Header back="/odrzavanje" kicker="Održavanje" title="Troškovi">
        <div className="flex gap-2 overflow-x-auto -mx-5 px-5">
          {seasons.map((y) => <Link key={y} href={`/odrzavanje/troskovi?s=${y}`} className={y === season ? "chip-on" : "chip"}>Sezona {y}</Link>)}
        </div>
      </Header>
      <main className="px-5 pb-6 flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-px bg-line border border-line">
          <div className="bg-white px-3.5 py-3"><div className="text-xs text-muted">Potrošeno</div><div className="font-serif text-2xl">{eur(totalSpent)}</div></div>
          <div className="bg-white px-3.5 py-3"><div className="text-xs text-muted">Još planirano (procjena)</div><div className="font-serif text-2xl">{eur(totalPlanned)}</div></div>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="h-section">Po apartmanu</h2>
          {rows.length === 0 ? <p className="text-sm text-muted m-0">Nema stavki u ovoj sezoni.</p> : (
            <table className="w-full bg-white border border-line text-sm border-collapse">
              <thead>
                <tr className="text-xs text-muted text-left">
                  <th className="font-normal px-3 py-2">Apartman</th>
                  <th className="font-normal px-3 py-2 text-right">Stavki</th>
                  <th className="font-normal px-3 py-2 text-right">Planirano</th>
                  <th className="font-normal px-3 py-2 text-right">Potrošeno</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className="border-t border-line">
                    <td className="px-3 py-2.5 font-serif text-[15px]">{r.name}</td>
                    <td className="px-3 py-2.5 text-right">{r.count}</td>
                    <td className="px-3 py-2.5 text-right">{eur(r.planned)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{eur(r.spent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {byKind.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="h-section">Po vrsti</h2>
            {byKind.map((k) => {
              const pct = totalSpent ? Math.round((k.spent / totalSpent) * 100) : 0;
              return (
                <div key={k.label} className="flex flex-col gap-1">
                  <div className="flex justify-between text-sm"><span>{k.label}</span><span>{eur(k.spent)} · {pct} %</span></div>
                  <div className="h-2 bg-sand"><div className="h-2 bg-olive" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </section>
        )}

        {paid.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="h-section">Plaćeno</h2>
            {paid.map((i) => (
              <Link key={i.id} href={`/odrzavanje/${i.id}`} className="bg-white border border-line px-4 py-2.5 flex justify-between gap-3 text-sm">
                <span className="flex flex-col">
                  <span className="text-[15px]">{i.title}</span>
                  <span className="text-xs text-muted">{unitName.get(i.unit_id)}{i.resolved_at ? ` · ${shortDate(i.resolved_at.slice(0, 10))}` : ""}</span>
                </span>
                <span className="font-semibold whitespace-nowrap">{eur(Number(i.actual_eur))}</span>
              </Link>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
