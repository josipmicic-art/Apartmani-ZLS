"use client";
import { useState, useTransition } from "react";

export function Checklist({ items, done, onSave, readOnly = false }: {
  items: string[]; done: string[]; onSave?: (items: string[]) => Promise<void>; readOnly?: boolean;
}) {
  const [checked, setChecked] = useState<string[]>(done);
  const [pending, start] = useTransition();
  const toggle = (item: string) => {
    if (readOnly || !onSave) return;
    const next = checked.includes(item) ? checked.filter((i) => i !== item) : [...checked, item];
    setChecked(next);
    start(() => onSave(next));
  };
  return (
    <fieldset className="border-0 p-0 m-0 flex flex-col gap-1">
      <legend className="text-xs text-muted mb-1">
        Check-lista · {checked.filter((c) => items.includes(c)).length}/{items.length}{pending ? " · spremam…" : ""}
      </legend>
      {items.map((item) => (
        <label key={item} className="flex items-center gap-3 min-h-[40px] text-[15px] cursor-pointer">
          <input type="checkbox" checked={checked.includes(item)} onChange={() => toggle(item)} disabled={readOnly}
            className="w-5 h-5 accent-[#6B6450]" />
          <span className={checked.includes(item) ? "text-muted line-through" : ""}>{item}</span>
        </label>
      ))}
    </fieldset>
  );
}
