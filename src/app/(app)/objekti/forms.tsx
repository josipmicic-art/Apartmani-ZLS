"use client";
import { useActionState, useState } from "react";
import { PhotoInput } from "@/components/PhotoInput";
import type { Property, Unit } from "@/lib/types";
import type { State } from "./actions";

export function PropertyForm({ action, property }: { action: (s: State, f: FormData) => Promise<State>; property?: Property }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="label">Naziv<input name="name" required defaultValue={property?.name} className="field" placeholder="npr. Kuća na jezeru Švica" /></label>
      <label className="label">Lokacija<input name="location" defaultValue={property?.location} className="field" placeholder="npr. Švica, Lika" /></label>
      <label className="label">Napomena o statusu<input name="status_note" defaultValue={property?.status_note} className="field" placeholder="npr. U pripremi" /></label>
      {state.error && <p role="alert" className="text-sm text-rust">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Spremam…" : "Spremi"}</button>
    </form>
  );
}

export function UnitForm({ action, unit, properties, defaultProperty, rentlioUnits, rentlioError, photoUrl }: {
  action: (s: State, f: FormData) => Promise<State>;
  unit?: Unit; properties: Property[]; defaultProperty?: string;
  rentlioUnits: { id: number; label: string }[]; rentlioError: string | null; photoUrl?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [showPw, setShowPw] = useState(false);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photoUrl && <img src={photoUrl} alt="" className="w-full aspect-[16/9] object-cover" />}
      <PhotoInput compact label={photoUrl ? "Zamijeni fotografiju" : "Dodaj fotografiju apartmana"} />
      <label className="label">Objekt
        <select name="property_id" defaultValue={unit?.property_id ?? defaultProperty ?? properties[0]?.id} className="field">
          {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Naziv<input name="name" required defaultValue={unit?.name} className="field" placeholder="Apartman 21" /></label>
        <label className="label">Kratki naziv<input name="short_name" defaultValue={unit?.short_name} className="field" placeholder="Ap. 21" /></label>
        <label className="label">Površina (m²)<input name="area_m2" inputMode="decimal" defaultValue={unit?.area_m2 ?? 35} className="field" /></label>
        <label className="label">Broj osoba<input name="max_guests" type="number" min={1} defaultValue={unit?.max_guests ?? 2} className="field" /></label>
      </div>
      <label className="label">Šifra kutije za ključ<input name="key_box_code" defaultValue={unit?.key_box_code} className="field" autoComplete="off" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Wi-Fi mreža<input name="wifi_name" defaultValue={unit?.wifi_name} className="field" /></label>
        <label className="label">Wi-Fi lozinka
          <span className="flex">
            <input name="wifi_password" type={showPw ? "text" : "password"} defaultValue={unit?.wifi_password} className="field" autoComplete="off" />
            <button type="button" onClick={() => setShowPw(!showPw)} className="border border-l-0 border-field px-2 text-xs text-olive-dark bg-white">{showPw ? "sakrij" : "prikaži"}</button>
          </span>
        </label>
      </div>
      <label className="label">Rentlio jedinica
        {rentlioUnits.length > 0 ? (
          <select name="rentlio_unit_id" defaultValue={unit?.rentlio_unit_id ?? ""} className="field">
            <option value="">— nije povezano —</option>
            {rentlioUnits.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        ) : (
          <>
            <input name="rentlio_unit_id" inputMode="numeric" defaultValue={unit?.rentlio_unit_id ?? ""} className="field" placeholder="ID jedinice u Rentliu" />
            {rentlioError && <span className="text-[11px]">Popis iz Rentlia nije dostupan: {rentlioError}</span>}
          </>
        )}
      </label>
      <label className="label">Napomene<textarea name="notes" rows={3} defaultValue={unit?.notes} className="field py-2" /></label>
      {state.error && <p role="alert" className="text-sm text-rust">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Spremam…" : "Spremi"}</button>
    </form>
  );
}
