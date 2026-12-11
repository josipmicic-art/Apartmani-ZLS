import Link from "next/link";
import { IconBack } from "./Icons";

/** Svijetlo zaglavlje (Kalendar, Održavanje, Objekti…). */
export function Header({ kicker, title, back, right, children }: {
  kicker?: string; title: string; back?: string; right?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <header className="px-5 pt-7 pb-3 flex flex-col gap-3" style={{ paddingTop: "max(28px, env(safe-area-inset-top))" }}>
      {back && (
        <Link href={back} className="flex items-center gap-1 text-sm text-olive-dark -ml-1 min-h-[32px]" aria-label="Natrag">
          <IconBack /> Natrag
        </Link>
      )}
      {kicker && <div className="text-xs tracking-[1.5px] uppercase text-muted">{kicker}</div>}
      <div className="flex items-end justify-between gap-3">
        <h1 className="m-0 font-serif font-normal text-[28px] leading-tight">{title}</h1>
        {right}
      </div>
      {children}
    </header>
  );
}

/** Tamno maslinasto zaglavlje (Danas, Moji zadaci). */
export function HeroHeader({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="bg-olive text-white px-6 pb-6 flex flex-col gap-1.5" style={{ paddingTop: "max(28px, env(safe-area-inset-top))" }}>
      <div className="text-xs tracking-[1.5px] uppercase opacity-85">{kicker}</div>
      <h1 className="m-0 font-serif font-normal text-[28px]">{title}</h1>
      {children}
    </header>
  );
}

export function Fab({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} aria-label={label}
      className="fixed right-5 z-20 w-14 h-14 bg-olive text-white flex items-center justify-center shadow-[0_4px_14px_rgba(43,42,38,.25)]"
      style={{ bottom: "calc(max(14px, env(safe-area-inset-bottom)) + 76px)" }}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
    </Link>
  );
}
