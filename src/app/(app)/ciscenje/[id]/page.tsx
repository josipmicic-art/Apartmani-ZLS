import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { getSettings, getUnits, lines, unitMap } from "@/lib/data";
import { signedUrls } from "@/lib/photos";
import { shortDate, timeOf, weekdayLong } from "@/lib/dates";
import { cleaningWindow } from "@/lib/format";
import { Badge, cleaningTone } from "@/components/Badge";
import { Checklist } from "@/components/Checklist";
import { Header } from "@/components/Header";
import { hr } from "@/i18n/hr";
import type { Cleaning, CleaningPhoto } from "@/lib/types";

export default async function CiscenjeDetalj({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const { data } = await supabase.from("cleanings").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Cleaning;
  const [units, settings, photoRes] = await Promise.all([
    getUnits(supabase),
    getSettings(supabase),
    supabase.from("cleaning_photos").select("*").eq("cleaning_id", id).order("created_at"),
  ]);
  const photos = (photoRes.data ?? []) as CleaningPhoto[];
  const urls = await signedUrls(supabase, photos.map((p) => p.path));
  const items = lines(settings.cleaning_checklist);
  const extra = (c.checklist ?? []).filter((i) => !items.includes(i));

  return (
    <>
      <Header back="/ciscenje" kicker={`${weekdayLong(c.date)} ${shortDate(c.date)}`} title={unitMap(units).get(c.unit_id)?.name ?? "Čišćenje"}>
        <div className="flex gap-2"><Badge tone={cleaningTone[c.status]}>{hr.cleaningStatus[c.status]}</Badge></div>
      </Header>
      <main className="px-5 pb-6 flex flex-col gap-5">
        <div className="text-sm text-muted">
          {[cleaningWindow(c), c.cleaner_name, c.started_at && `počelo ${timeOf(c.started_at)}`, c.done_at && `završeno ${timeOf(c.done_at)}`].filter(Boolean).join(" · ")}
        </div>
        {items.length > 0 && <div className="card"><Checklist items={[...items, ...extra]} done={c.checklist ?? []} readOnly /></div>}
        <section className="flex flex-col gap-2">
          <h2 className="h-section">Fotografije</h2>
          {photos.length === 0 && <p className="text-sm text-muted m-0">Servis nije dodao fotografije.</p>}
          <div className="grid grid-cols-2 gap-2">
            {photos.map((p) => (
              <a key={p.id} href={urls.get(p.path)} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls.get(p.path)} alt="Gotov apartman" className="w-full aspect-[4/3] object-cover bg-sand" />
              </a>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
