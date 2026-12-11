import { requireMember } from "@/lib/auth";
import { getUnits } from "@/lib/data";
import { Header } from "@/components/Header";
import { ItemForm } from "../ItemForm";
import { createItem } from "../actions";

export default async function NovaStavka({ searchParams }: { searchParams: Promise<{ unit?: string }> }) {
  const { supabase, profile } = await requireMember();
  const units = await getUnits(supabase);
  const { unit } = await searchParams;
  const cleaner = profile.role !== "owner";
  return (
    <>
      <Header back={cleaner ? "/zadaci" : "/odrzavanje"} title={cleaner ? "Prijavi problem" : "Nova stavka"} />
      <main className="px-5 pb-6">
        <ItemForm action={createItem} units={units} withPhotos simple={cleaner} defaultUnit={unit}
          submitLabel={cleaner ? "Pošalji prijavu" : "Spremi stavku"} />
      </main>
    </>
  );
}
