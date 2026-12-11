import { LoginForm } from "./LoginForm";

export default function Prijava() {
  return (
    <main className="min-h-dvh flex flex-col">
      <div className="bg-olive text-white px-7 pt-20 pb-12 flex flex-col gap-2">
        <div className="text-xs tracking-[1.5px] uppercase opacity-85">Zadar · Švica</div>
        <h1 className="m-0 font-serif font-normal text-4xl">Apartmani ZLS</h1>
        <div className="w-12 h-px bg-white/70 mt-2" />
      </div>
      <div className="flex-1 px-7 py-10 max-w-md w-full">
        <h2 className="h-section mb-6">Prijava</h2>
        <LoginForm />
      </div>
    </main>
  );
}
