"use client";
import { useActionState } from "react";
import { addMember, checkRentlio, saveSettings, type State } from "./actions";

export function SettingsForm({ settings }: { settings: Record<string, string> }) {
  const [state, action, pending] = useActionState<State, FormData>(saveSettings, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Cijena čišćenja (€/m²)
          <input name="cleaning_price_per_m2" inputMode="decimal" defaultValue={settings.cleaning_price_per_m2} className="field" placeholder="npr. 1,20" />
        </label>
        <label className="label">WhatsApp servisa
          <input name="cleaning_whatsapp" inputMode="tel" defaultValue={settings.cleaning_whatsapp} className="field" placeholder="+385 91 …" />
        </label>
        <label className="label">Odjava gostiju
          <input name="checkout_time" type="time" defaultValue={settings.checkout_time || "10:00"} className="field" />
        </label>
        <label className="label">Prijava gostiju
          <input name="checkin_time" type="time" defaultValue={settings.checkin_time || "15:00"} className="field" />
        </label>
      </div>
      <label className="label">Check-lista čišćenja (jedna stavka po retku)
        <textarea name="cleaning_checklist" rows={8} defaultValue={settings.cleaning_checklist} className="field py-2" />
      </label>
      <label className="label">Potrošni materijal (jedna stavka po retku)
        <textarea name="supply_items" rows={8} defaultValue={settings.supply_items} className="field py-2" />
      </label>
      {state.error && <p role="alert" className="text-sm text-rust m-0">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-sage m-0">{state.ok}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Spremam…" : "Spremi postavke"}</button>
    </form>
  );
}

export function AddMemberForm() {
  const [state, action, pending] = useActionState<State, FormData>(addMember, {});
  return (
    <form action={action} className="flex flex-col gap-3 bg-white border border-line p-4">
      <div className="text-sm font-semibold">Dodaj korisnika</div>
      <label className="label">Ime<input name="full_name" className="field" placeholder="npr. Ivana" /></label>
      <label className="label">E-mail<input name="email" type="email" required className="field" /></label>
      <label className="label">Početna lozinka (barem 8 znakova)<input name="password" type="text" minLength={8} required autoComplete="off" className="field" /></label>
      <label className="label">Uloga
        <select name="role" className="field" defaultValue="cleaner">
          <option value="owner">Vlasnik (sve)</option>
          <option value="cleaner">Servis za čišćenje (samo zadaci)</option>
        </select>
      </label>
      {state.error && <p role="alert" className="text-sm text-rust m-0">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-sage m-0">{state.ok}</p>}
      <button className="btn-outline" disabled={pending}>{pending ? "Dodajem…" : "Dodaj"}</button>
    </form>
  );
}

export function RentlioCheck() {
  const [state, action, pending] = useActionState<State, FormData>(checkRentlio, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <button className="btn-outline" disabled={pending}>{pending ? "Provjeravam…" : "Provjeri vezu s Rentliom"}</button>
      {state.error && <p role="alert" className="text-sm text-rust m-0 break-all">{state.error}</p>}
      {state.ok && <pre className="text-xs bg-white border border-line p-2 m-0 whitespace-pre-wrap break-all">{state.ok}</pre>}
    </form>
  );
}
