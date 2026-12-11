/** Svi zajednički nazivi na jednom mjestu, kako bi se kasnije lako dodao drugi jezik. */
export const hr = {
  appName: "Apartmani ZLS",
  nav: { danas: "Danas", kalendar: "Kalendar", ciscenje: "Čišćenje", odrzavanje: "Održavanje", objekti: "Objekti", zadaci: "Zadaci", prijavi: "Prijavi problem" },
  cleaningStatus: {
    scheduled: "Zakazano",
    confirmed: "Potvrđeno",
    in_progress: "U tijeku",
    done: "Gotovo",
    canceled: "Otkazano",
  },
  kind: { popravak: "Popravak", zamjena: "Zamjena", nabava: "Nabava", poboljsanje: "Poboljšanje" },
  priority: { hitno: "Hitno", prije_sezone: "Prije sezone", moze_cekati: "Može čekati" },
  itemStatus: { otvoreno: "Otvoreno", u_tijeku: "U tijeku", rijeseno: "Riješeno" },
  role: { owner: "Vlasnik", cleaner: "Servis za čišćenje", pending: "Bez pristupa" },
  rooms: ["Kupaonica", "Kuhinja", "Spavaća soba", "Dnevni boravak", "Terasa", "Hodnik", "Vanjski prostor"],
} as const;

export function guests(adults: number | null, children: number | null): string {
  const a = adults ?? 0;
  const c = children ?? 0;
  const ad = a === 1 ? "1 odrasla osoba" : a >= 2 && a <= 4 ? `${a} odrasle osobe` : `${a} odraslih osoba`;
  if (!c) return ad;
  return `${ad} + ${c} ${c === 1 ? "dijete" : "djece"}`;
}
