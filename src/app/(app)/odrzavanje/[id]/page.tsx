import { notFound } from "next/navigation";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { getUnits, unitMap } from "@/lib/data";
import { signedUrls } from "@/lib/photos";
import { shortDate, todayISO } from "@/lib/dates";
import { eur } from "@/lib/format";
import { Badge, priorityTone } from "@/components/Badge";
import { Header } from "@/components/Header";
import { PhotoInput } from "@/components/PhotoInput";
import { SubmitButton } from "@/components/SubmitButton";
import { hr } from "@/i18n/hr";
import { addComment, addPhotos, deleteItem, resolveWithCost, setItemStatus } from "../actions";
import type { ItemComment, ItemPhoto, MaintenanceItem, Profile } from "@/lib/types";

export default async function Stavka({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireMember();
  const owner = profile.role === "owner";
  const { data } = await supabase.from("maintenance_items").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const it = data as MaintenanceItem;
  const [units, photosRes, commentsRes, peopleRes] = await Promise.all([
    getUnits(supabase),
    supabase.from("item_photos").select("*").eq("item_id", id).order("created_at"),
    supabase.from("item_comments").select("*").eq("item_id", id).order("created_at"),
    supabase.from("profiles").select("id, full_name, email"),
  ]);
  const unit = unitMap(units).get(it.unit_id);
  const photos = (photosRes.data ?? []) as ItemPhoto[];
  const comments = (commentsRes.data ?? []) as ItemComment[];
  const people = new Map(((peopleRes.data ?? []) as Profile[]).map((p) => [p.id, p.full_name || p.email]));
  const urls = await signedUrls(supabase, photos.map((p) => p.path));

  let nextGuest: string | null = null;
  if (owner) {
    const { data: r } = await supabase.from("reservations").select("arrival, departure").eq("unit_id", it.unit_id)
      .eq("canceled", false).gte("departure", todayISO()).order("arrival").limit(1).maybeSingle();
    if (r) nextGuest = r.arrival <= todayISO() ? `do ${shortDate(r.departure)}` : `od ${shortDate(r.arrival)}`;
  }

  const boundStatus = (s: "otvoreno" | "u_tijeku" | "rijeseno") => setItemStatus.bind(null, id, s);

  return (
    <>
      <Header back={owner ? "/odrzavanje" : "/zadaci"} kicker={[unit?.name, it.room.toLowerCase()].filter(Boolean).join(" · ")} title={it.title}
        right={owner ? <Link href={`/odrzavanje/${id}/uredi`} className="text-sm text-olive-dark underline pb-1">Uredi</Link> : undefined}>
        <div className="flex gap-2 flex-wrap">
          <Badge tone={priorityTone[it.priority]}>{hr.priority[it.priority]}</Badge>
          <Badge tone={it.status === "rijeseno" ? "sage" : "stone"}>{hr.itemStatus[it.status]}</Badge>
          <Badge>{hr.kind[it.kind]}</Badge>
        </div>
      </Header>

      <main className="px-5 flex flex-col gap-5 pb-6">
        <section className="flex flex-col gap-2">
          <h2 className="h-section">Fotografije</h2>
          <div className="grid grid-cols-2 gap-2">
            {photos.map((p) => (
              <a key={p.id} href={urls.get(p.path)} target="_blank" rel="noreferrer" className="relative block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls.get(p.path)} alt={`Fotografija ${p.phase}`} className="w-full aspect-[4/3] object-cover bg-sand" />
                <span className="absolute left-0 bottom-0 bg-ink/70 text-white text-[11px] px-2 py-0.5">
                  {p.phase === "prije" ? "Prije" : "Poslije"} · {shortDate(p.created_at.slice(0, 10))}
                </span>
              </a>
            ))}
          </div>
          <form action={addPhotos.bind(null, id)} className="flex flex-col gap-2">
            <input type="hidden" name="phase" value={photos.length && it.status !== "otvoreno" ? "poslije" : "prije"} />
            <PhotoInput compact label={photos.length && it.status !== "otvoreno" ? "Dodaj „poslije”" : "Dodaj fotografiju"} />
            <SubmitButton className="btn-outline" pendingText="Spremam…">Spremi fotografije</SubmitButton>
          </form>
        </section>

        {it.description && <p className="text-[15px] leading-relaxed m-0 whitespace-pre-wrap">{it.description}</p>}

        <dl className="grid grid-cols-2 gap-px bg-line border border-line m-0">
          {[
            ["Procjena", eur(it.estimate_eur != null ? Number(it.estimate_eur) : null)],
            ["Stvarni trošak", eur(it.actual_eur != null ? Number(it.actual_eur) : null)],
            ["Rok", it.due_date ? shortDate(it.due_date) : "–"],
            ["Zadužen", it.assignee || "–"],
            ["Idući gost", nextGuest ?? "–"],
            ["Prijavljeno", shortDate(it.created_at.slice(0, 10))],
          ].map(([k, v]) => (
            <div key={k} className="bg-white px-3.5 py-3">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="m-0 font-serif text-lg">{v}</dd>
            </div>
          ))}
        </dl>

        <section className="flex flex-col gap-3">
          <h2 className="h-section">Komentari</h2>
          {comments.length === 0 && <p className="text-sm text-muted m-0">Još nema komentara.</p>}
          {comments.map((c) => (
            <div key={c.id} className="text-sm">
              <span className="font-semibold">{people.get(c.author_id ?? "") ?? "Netko"}</span>
              <span className="text-muted"> · {shortDate(c.created_at.slice(0, 10))}</span>
              <p className="m-0 mt-0.5 whitespace-pre-wrap">{c.body}</p>
            </div>
          ))}
          <form action={addComment.bind(null, id)} className="flex gap-2">
            <input name="body" required placeholder="Komentiraj…" className="field flex-1" aria-label="Komentar" />
            <SubmitButton className="btn-outline" pendingText="…">Pošalji</SubmitButton>
          </form>
        </section>

        {owner && (
          <div className="flex flex-col gap-2 mt-2">
            {it.status === "otvoreno" && (
              <form action={boundStatus("u_tijeku")}><SubmitButton className="btn-outline w-full">Označi „u tijeku”</SubmitButton></form>
            )}
            {it.status !== "rijeseno" ? (
              <form action={resolveWithCost.bind(null, id)} className="flex gap-2 items-end">
                <label className="label w-32">Stvarni trošak (€)
                  <input name="actual_eur" inputMode="decimal" defaultValue={it.actual_eur ?? it.estimate_eur ?? ""} className="field" />
                </label>
                <SubmitButton className="btn-primary flex-1">Označi riješeno</SubmitButton>
              </form>
            ) : (
              <form action={boundStatus("otvoreno")}><SubmitButton className="btn-outline w-full">Ponovno otvori</SubmitButton></form>
            )}
            <form action={deleteItem.bind(null, id)}>
              <SubmitButton className="btn-danger w-full" confirm="Obrisati ovu stavku i njezine fotografije?">Obriši stavku</SubmitButton>
            </form>
          </div>
        )}
      </main>
    </>
  );
}
