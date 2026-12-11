"use client";
import { useActionState } from "react";
import { createManualCleaning } from "../actions";

export function ManualCleaningForm({ units, today }: { units: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(createManualCleaning, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="label">Apartman
        <select name="unit_id" className="field">{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Datum<input type="date" name="date" defaultValue={today} className="field" required /></label>
        <label className="label">Od<input type="time" name="from" defaultValue="10:00" className="field" /></label>
      </div>
      <label className="label">Napomena<input name="note" className="field" placeholder="npr. generalno čišćenje prije sezone" /></label>
      {state.error && <p role="alert" className="text-sm text-rust">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Spremam…" : "Dodaj čišćenje"}</button>
    </form>
  );
}
