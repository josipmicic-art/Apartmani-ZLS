import { SubmitButton } from "./SubmitButton";

/** Kvačice za potrošni materijal + slobodan unos. Radi i bez JavaScripta. */
export function SupplyForm({ action, catalog, units, missing = [] }: {
  action: (form: FormData) => Promise<void>;
  catalog: string[];
  units?: { id: string; name: string }[];
  missing?: string[];
}) {
  const miss = new Set(missing.map((m) => m.toLowerCase()));
  return (
    <form action={action} className="flex flex-col gap-3">
      {units && (
        <label className="label">Apartman
          <select name="unit_id" className="field">{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {catalog.map((c) => (
          <label key={c} className="cursor-pointer">
            <input type="checkbox" name="item" value={c} className="peer sr-only" disabled={miss.has(c.toLowerCase())} />
            <span className={`chip peer-checked:bg-olive peer-checked:text-white peer-focus-visible:outline-2 ${miss.has(c.toLowerCase()) ? "opacity-50 line-through" : ""}`}>{c}</span>
          </label>
        ))}
      </div>
      <label className="label">Nešto drugo (odvoji zarezom)
        <input name="other" className="field" placeholder="npr. žarulja u kupaonici, ulje" />
      </label>
      <SubmitButton className="btn-outline" pendingText="Šaljem…">Prijavi što nedostaje</SubmitButton>
    </form>
  );
}
