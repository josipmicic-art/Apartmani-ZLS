"use client";
import { useActionState } from "react";
import { PhotoInput } from "@/components/PhotoInput";
import { hr } from "@/i18n/hr";
import type { MaintenanceItem, Unit } from "@/lib/types";
import type { FormState } from "./actions";

function Segments({ name, options, value }: { name: string; options: [string, string][]; value: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className="cursor-pointer">
          <input type="radio" name={name} value={v} defaultChecked={v === value} className="peer sr-only" />
          <span className="chip peer-checked:bg-olive peer-checked:text-white peer-focus-visible:outline-2">{l}</span>
        </label>
      ))}
    </div>
  );
}

export function ItemForm({ action, units, item, withPhotos, simple, defaultUnit, submitLabel = "Spremi stavku" }: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  units: Unit[];
  item?: MaintenanceItem;
  withPhotos?: boolean;
  simple?: boolean;
  defaultUnit?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {withPhotos && <PhotoInput />}
      <label className="label">Naslov
        <input name="title" required defaultValue={item?.title} className="field" placeholder="npr. Slavina u tušu kaplje" />
      </label>
      <div className="label">Apartman
        <Segments name="unit_id" options={units.map((u) => [u.id, u.short_name || u.name])} value={item?.unit_id ?? defaultUnit ?? units[0]?.id ?? ""} />
      </div>
      <label className="label">Prostorija
        <input name="room" list="rooms" defaultValue={item?.room} className="field" placeholder="npr. Kupaonica" />
        <datalist id="rooms">{hr.rooms.map((r) => <option key={r} value={r} />)}</datalist>
      </label>
      {!simple && (
        <>
          <div className="label">Vrsta
            <Segments name="kind" options={Object.entries(hr.kind)} value={item?.kind ?? "popravak"} />
          </div>
          <div className="label">Prioritet
            <Segments name="priority" options={Object.entries(hr.priority)} value={item?.priority ?? "prije_sezone"} />
          </div>
        </>
      )}
      {simple && <input type="hidden" name="priority" value="hitno" />}
      <label className="label">Opis
        <textarea name="description" rows={3} defaultValue={item?.description} className="field py-2" />
      </label>
      {!simple && (
        <div className="grid grid-cols-2 gap-3">
          <label className="label">Procjena (€)
            <input name="estimate_eur" inputMode="decimal" defaultValue={item?.estimate_eur ?? ""} className="field" />
          </label>
          <label className="label">Rok
            <input name="due_date" type="date" defaultValue={item?.due_date ?? ""} className="field" />
          </label>
          <label className="label">Stvarni trošak (€)
            <input name="actual_eur" inputMode="decimal" defaultValue={item?.actual_eur ?? ""} className="field" placeholder="kad je plaćeno" />
          </label>
          <label className="label">Zadužen
            <input name="assignee" defaultValue={item?.assignee} className="field" placeholder="npr. Josip" />
          </label>
        </div>
      )}
      {state.error && <p role="alert" className="text-sm text-rust">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Spremam…" : submitLabel}</button>
    </form>
  );
}
