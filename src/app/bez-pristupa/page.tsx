import { signOut } from "../prijava/actions";

export default function BezPristupa() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="font-serif text-2xl font-normal">Još nemaš pristup</h1>
      <p className="text-muted max-w-sm">Zamoli Josipa ili Ivanu da te dodaju u aplikaciju, pa se ponovno prijavi.</p>
      <form action={signOut}><button className="btn-outline">Odjava</button></form>
    </main>
  );
}
