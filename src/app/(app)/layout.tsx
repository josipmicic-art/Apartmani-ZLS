import { BottomNav } from "@/components/BottomNav";
import { requireMember } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireMember();
  return (
    <div className="min-h-dvh max-w-xl mx-auto bg-paper pb-28">
      {children}
      <BottomNav role={profile.role === "owner" ? "owner" : "cleaner"} />
    </div>
  );
}
