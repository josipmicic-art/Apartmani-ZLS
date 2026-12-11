"use client";
import { useRef, useState } from "react";
import { IconCamera } from "./Icons";

/** Smanji fotografiju s mobitela (najviše 1600 px, JPEG) prije slanja. */
async function compress(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function PhotoInput({ name = "photos", label = "Fotografiraj", compact = false }: { name?: string; label?: string; compact?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setBusy(true);
    const small = await Promise.all(files.map(compress));
    const dt = new DataTransfer();
    small.forEach((f) => dt.items.add(f));
    if (ref.current) ref.current.files = dt.files;
    setPreviews(small.map((f) => URL.createObjectURL(f)));
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <label className={`cursor-pointer border border-dashed border-field bg-white flex items-center justify-center gap-2 text-olive-dark ${compact ? "min-h-[48px] text-sm" : "min-h-[120px] flex-col text-sm"}`}>
        <IconCamera />
        {busy ? "Pripremam…" : previews.length ? `${previews.length} ${previews.length === 1 ? "fotografija" : "fotografije"} · promijeni` : label}
        <input ref={ref} type="file" name={name} accept="image/*" multiple className="sr-only" onChange={onChange} />
      </label>
      {previews.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((src) => <img key={src} src={src} alt="" className="w-full aspect-square object-cover" />)}
        </div>
      )}
    </div>
  );
}
