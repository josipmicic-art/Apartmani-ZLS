import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { getUnits } from "@/lib/data";
import { Header } from "@/components/Header";
import { ItemForm } from "../../ItemForm";
import { updateItem } from "../../actions";
import type { MaintenanceItem } from "@/lib/types";

export default async function Uredi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const { data } = await supabase.from("maintenance_items").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const units = await getUnits(supabase);
  return (
    <>
      <Header back={`/odrzavanje/${id}`} title="Uredi stavku" />
      <main className="px-5 pb-6">
        <ItemForm action={updateItem.bind(null, id)} units={units} item={data as MaintenanceItem} submitLabel="Spremi promjene" />
      </main>
    </>
  );
}
