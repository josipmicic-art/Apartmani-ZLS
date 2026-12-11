"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBroom, IconCalendar, IconHouse, IconSun, IconWrench, IconList, IconAlert } from "./Icons";
import { hr } from "@/i18n/hr";

const ownerItems = [
  { href: "/", label: hr.nav.danas, Icon: IconSun },
  { href: "/kalendar", label: hr.nav.kalendar, Icon: IconCalendar },
  { href: "/ciscenje", label: hr.nav.ciscenje, Icon: IconBroom },
  { href: "/odrzavanje", label: hr.nav.odrzavanje, Icon: IconWrench },
  { href: "/objekti", label: hr.nav.objekti, Icon: IconHouse },
];
const cleanerItems = [
  { href: "/zadaci", label: hr.nav.zadaci, Icon: IconList },
  { href: "/odrzavanje/nova", label: hr.nav.prijavi, Icon: IconAlert },
];

export function BottomNav({ role }: { role: "owner" | "cleaner" }) {
  const path = usePathname();
  const items = role === "owner" ? ownerItems : cleanerItems;
  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || (path.startsWith(href + "/") && href !== "/odrzavanje/nova"));
  return (
    <nav
      className="fixed bottom-0 inset-x-0 mx-auto max-w-xl z-20 bg-white border-t border-line grid pt-2 px-1"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
    >
      {items.map(({ href, label, Icon }) => {
        const on = isActive(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className={`flex flex-col items-center gap-1 text-[11px] min-h-[44px] ${on ? "text-olive font-semibold" : "text-faint"}`}>
            <Icon />{label}
          </Link>
        );
      })}
    </nav>
  );
}
