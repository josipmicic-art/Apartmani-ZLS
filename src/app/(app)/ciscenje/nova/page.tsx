import { requireOwner } from "@/lib/auth";
import { getUnits } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { Header } from "@/components/Header";
import { ManualCleaningForm } from "./ManualCleaningForm";

export default async function NovoCiscenje() {
  const { supabase } = await requireOwner();
  const units = await getUnits(supabase);
  return (
    <>
      <Header back="/ciscenje" kicker="Izvan rasporeda" title="Dodaj čišćenje" />
      <main className="px-5 pb-6">
        <ManualCleaningForm units={units.map((u) => ({ id: u.id, name: u.name }))} today={todayISO()} />
      </main>
    </>
  );
}
