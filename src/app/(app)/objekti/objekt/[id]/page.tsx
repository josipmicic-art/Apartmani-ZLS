import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { Header } from "@/components/Header";
import { PropertyForm } from "../../forms";
import { saveProperty } from "../../actions";
import type { Property } from "@/lib/types";

export default async function ObjektPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  let property: Property | undefined;
  if (id !== "novi") {
    const { data } = await supabase.from("properties").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    property = data as Property;
  }
  return (
    <>
      <Header back="/objekti" title={property ? "Uredi objekt" : "Novi objekt"} />
      <main className="px-5 pb-6">
        <PropertyForm action={saveProperty.bind(null, property?.id ?? null)} property={property} />
      </main>
    </>
  );
}
