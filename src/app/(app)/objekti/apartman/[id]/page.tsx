import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { getProperties } from "@/lib/data";
import { signedUrls } from "@/lib/photos";
import { listRentlioUnits } from "@/lib/rentlio";
import { Header } from "@/components/Header";
import { SubmitButton } from "@/components/SubmitButton";
import { UnitForm } from "../../forms";
import { deleteUnit, saveUnit } from "../../actions";
import type { Unit } from "@/lib/types";

export default async function ApartmanPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ objekt?: string }>;
}) {
  const { id } = await params;
  const { objekt } = await searchParams;
  const { supabase } = await requireOwner();
  let unit: Unit | undefined;
  if (id !== "novi") {
    const { data } = await supabase.from("units").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    unit = data as Unit;
  }
  const properties = await getProperties(supabase);
  let rentlioUnits: { id: number; label: string }[] = [];
  let rentlioError: string | null = null;
  try {
    rentlioUnits = (await listRentlioUnits()).map((u) => ({ id: u.id, label: `${u.preferred ? "★ " : ""}${u.propertyName} – ${u.name}` }));
    if (!rentlioUnits.length) rentlioError = "Rentlio nije vratio nijednu jedinicu. Otvori Postavke → Provjeri vezu s Rentliom.";
  } catch (e) {
    rentlioError = e instanceof Error ? e.message : "Rentlio nije dostupan.";
  }
  const photo = unit?.photo_path ? (await signedUrls(supabase, [unit.photo_path])).get(unit.photo_path) : undefined;

  return (
    <>
      <Header back="/objekti" title={unit ? unit.name : "Novi apartman"} />
      <main className="px-5 pb-6 flex flex-col gap-4">
        <UnitForm action={saveUnit.bind(null, unit?.id ?? null)} unit={unit} properties={properties}
          defaultProperty={objekt} rentlioUnits={rentlioUnits} rentlioError={rentlioError} photoUrl={photo} />
        {unit && (
          <form action={deleteUnit.bind(null, unit.id)}>
            <SubmitButton className="btn-danger w-full" confirm="Obrisati apartman? Obrisat će se i njegova čišćenja i stavke održavanja.">Obriši apartman</SubmitButton>
          </form>
        )}
      </main>
    </>
  );
}
