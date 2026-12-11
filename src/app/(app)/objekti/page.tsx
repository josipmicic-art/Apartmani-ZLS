import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { getProperties, getUnits } from "@/lib/data";
import { signedUrls } from "@/lib/photos";
import { Header } from "@/components/Header";
import { IconSettings } from "@/components/Icons";

export default async function Objekti() {
  const { supabase } = await requireOwner();
  const [properties, units] = await Promise.all([getProperties(supabase), getUnits(supabase)]);
  const photos = await signedUrls(supabase, units.map((u) => u.photo_path ?? ""));

  return (
    <>
      <Header kicker={`${properties.length} ${properties.length === 1 ? "objekt" : "objekta"} · ${units.length} apartmana`} title="Objekti"
        right={<Link href="/postavke" className="flex items-center gap-1 text-sm text-olive-dark p-1"><IconSettings /> Postavke</Link>} />
      <main className="px-5 flex flex-col gap-6">
        {properties.map((p) => {
          const us = units.filter((u) => u.property_id === p.id);
          const linked = us.some((u) => u.rentlio_unit_id);
          return (
            <section key={p.id} className="flex flex-col gap-3">
              <div className="flex justify-between items-baseline gap-2">
                <h2 className="h-section">{[p.location, linked ? "povezano s Rentliom" : null].filter(Boolean).join(" · ") || p.name}</h2>
                <Link href={`/objekti/objekt/${p.id}`} className="text-xs text-olive-dark underline">Uredi</Link>
              </div>
              {us.length === 0 && (
                <div className="card flex flex-col gap-1">
                  <span className="font-serif text-lg">{p.name}</span>
                  {p.status_note && <span className="text-sm text-muted">{p.status_note}</span>}
                </div>
              )}
              {us.map((u) => {
                const photo = u.photo_path ? photos.get(u.photo_path) : null;
                return (
                  <Link key={u.id} href={`/objekti/apartman/${u.id}`} className="bg-white border border-line flex flex-col">
                    {photo
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={photo} alt={u.name} className="w-full aspect-[16/9] object-cover" />
                      : <span className="w-full aspect-[16/9] bg-sand flex items-center justify-center text-sm text-muted">Fotografija apartmana</span>}
                    <span className="px-4 py-3 flex flex-col gap-1.5">
                      <span className="flex justify-between items-baseline">
                        <span className="font-serif text-xl">{u.name}</span>
                        <span className="text-sm text-muted">{Number(u.area_m2)} m² · {u.max_guests} osobe</span>
                      </span>
                      <span className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                        <span className="text-muted">Šifra kutije za ključ</span><span>{u.key_box_code ? "•••• (otvori za prikaz)" : "–"}</span>
                        <span className="text-muted">Wi-Fi</span><span>{u.wifi_name || "–"}</span>
                        <span className="text-muted">Rentlio jedinica</span><span>{u.rentlio_unit_id ? "povezano" : "nije povezano"}</span>
                      </span>
                    </span>
                  </Link>
                );
              })}
              <Link href={`/objekti/apartman/novi?objekt=${p.id}`} className="btn-outline min-h-[44px] text-sm">Dodaj apartman</Link>
            </section>
          );
        })}
        <Link href="/objekti/objekt/novi" className="btn-outline">Dodaj objekt</Link>
      </main>
    </>
  );
}
