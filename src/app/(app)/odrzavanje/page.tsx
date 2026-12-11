import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getUnits, unitMap } from "@/lib/data";
import { signedUrls } from "@/lib/photos";
import { eur } from "@/lib/format";
import { Badge, priorityTone } from "@/components/Badge";
import { Fab, Header } from "@/components/Header";
import { hr } from "@/i18n/hr";
import type { ItemPhoto, MaintenanceItem } from "@/lib/types";

const prio = { hitno: 0, prije_sezone: 1, moze_cekati: 2 } as const;
const stat = { u_tijeku: 0, otvoreno: 0, rijeseno: 1 } as const;

export default async function Odrzavanje({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { supabase } = await requireOwner();
  const { f = "sve" } = await searchParams;
  const units = await getUnits(supabase);
  const um = unitMap(units);
  let q = supabase.from("maintenance_items").select("*, item_photos(path, phase, created_at)").order("created_at", { ascending: false });
  if (f === "hitno") q = q.eq("priority", "hitno");
  else if (f !== "sve") q = q.eq("unit_id", f);
  const { data } = await q;
  const items = ((data ?? []) as (MaintenanceItem & { item_photos: ItemPhoto[] })[]).sort(
    (a, b) => stat[a.status] - stat[b.status] || prio[a.priority] - prio[b.priority],
  );
  const open = items.filter((i) => i.status !== "rijeseno");
  const total = open.reduce((s, i) => s + (Number(i.estimate_eur) || 0), 0);
  const spent = items.reduce((s, i) => s + (Number(i.actual_eur) || 0), 0);
  const thumbs = await signedUrls(supabase, items.map((i) => i.item_photos[0]?.path).filter(Boolean));
  const year = new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0);

  const filters: [string, string][] = [["sve", "Sve"], ...units.map((u) => [u.id, u.short_name || u.name] as [string, string]), ["hitno", "Hitno"]];

  return (
    <>
      <Header kicker={`Priprema sezone ${year}`} title="Održavanje">
        <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1">
          {filters.map(([v, l]) => (
            <Link key={v} href={`/odrzavanje?f=${v}`} className={f === v ? "chip-on" : "chip"}>{l}</Link>
          ))}
        </div>
      </Header>
      <main className="px-5 flex flex-col gap-3">
        <div className="text-sm text-muted flex justify-between gap-2 flex-wrap">
          <span>{open.length} {open.length === 1 ? "otvorena stavka" : open.length < 5 && open.length > 0 ? "otvorene stavke" : "otvorenih stavki"} · procjena <span className="font-semibold text-ink">{eur(total)}</span>{spent ? <> · potrošeno <span className="font-semibold text-ink">{eur(spent)}</span></> : null}</span>
          <Link href="/odrzavanje/troskovi" className="text-olive-dark underline">Troškovi ›</Link>
        </div>
        {items.length === 0 && <p className="text-sm text-muted">Nema stavki. Dodaj prvu tipkom +.</p>}
        {items.map((it) => {
          const thumb = thumbs.get(it.item_photos[0]?.path);
          const done = it.status === "rijeseno";
          return (
            <Link key={it.id} href={`/odrzavanje/${it.id}`} className={`bg-white border border-line p-2.5 flex gap-3 items-center ${done ? "opacity-75" : ""}`}>
              {thumb
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={thumb} alt="" className="w-16 h-16 object-cover shrink-0" />
                : <span className="w-16 h-16 shrink-0 bg-sand flex items-center justify-center text-[11px] text-muted">Foto</span>}
              <span className="flex-1 min-w-0 flex flex-col gap-1">
                <span className={`text-[15px] font-medium ${done ? "line-through" : ""}`}>{it.title}</span>
                <span className="text-[13px] text-muted truncate">
                  {[um.get(it.unit_id)?.name, it.room.toLowerCase(), hr.kind[it.kind].toLowerCase()].filter(Boolean).join(" · ")}
                </span>
                <span className="text-[13px] text-muted">{done ? hr.priority[it.priority] : hr.itemStatus[it.status]}{it.actual_eur != null ? ` · plaćeno ${eur(Number(it.actual_eur))}` : it.estimate_eur != null ? ` · ${eur(Number(it.estimate_eur))}` : ""}</span>
              </span>
              {done ? <Badge tone="sage">Riješeno</Badge> : <Badge tone={priorityTone[it.priority]}>{hr.priority[it.priority]}</Badge>}
            </Link>
          );
        })}
      </main>
      <Fab href={`/odrzavanje/nova${f !== "sve" && f !== "hitno" ? `?unit=${f}` : ""}`} label="Nova stavka" />
    </>
  );
}
