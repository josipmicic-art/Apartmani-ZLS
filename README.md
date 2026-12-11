# Apartmani ZLS

Aplikacija (PWA) za vođenje apartmana: dolasci i odlasci iz Rentlia, raspored čišćenja za servis
i popis održavanja s fotografijama. Radi na mobitelu kao instalirana aplikacija („Dodaj na početni zaslon”).

**Tehnologija:** Next.js 16 · Supabase (baza, prijava, fotografije) · Vercel (hosting + dnevna sinkronizacija)

## Ekrani

| Vlasnici (Josip, Ivana) | Servis za čišćenje |
| --- | --- |
| Danas, Kalendar, Čišćenje, Održavanje, Objekti, Postavke | Moji zadaci, Prijavi problem |

## Kako radi

- **Rentlio** (samo čitanje): rezervacije stižu odmah preko webhooka, a svako jutro u 5 h aplikacija
  ih ponovno povuče (Vercel Cron → `/api/rentlio/sync`). Ključ je samo u varijabli `RENTLIO_API_KEY` na Vercelu.
- **Čišćenja** nastaju automatski: svaki odlazak gosta = jedno čišćenje od odjave (10:00) do prijave
  idućeg gosta (15:00). Servis potvrđuje, počinje i završava čišćenje u aplikaciji.
- **WhatsApp**: na ekranu Čišćenje tipka „Pošalji raspored servisu” otvara WhatsApp s gotovom porukom i poveznicom.
- **Prijava**: e-mail + lozinka. Prvi korisnik postaje vlasnik; ostale dodaje vlasnik u Postavkama.
  Prijava kodom s e-maila radi tek kad se u Supabaseu postavi vlastiti SMTP (besplatni Supabase e-mail šalje samo članovima tima).
- **Uloge i sigurnost**: pravila pristupa su u bazi (RLS). Servis ne vidi imena gostiju ni rezervacije.
- **Jezik**: hrvatski; zajednički nazivi su u `src/i18n/hr.ts` radi lakšeg dodavanja jezika.

## Postavljanje (jednom)

1. **Supabase** → SQL Editor → zalijepi i pokreni `supabase/migrations/0001_init.sql`.
2. **Supabase** → Authentication → Users → *Add user* → *Create new user* (svoj e-mail + lozinka, *Auto Confirm*). Taj korisnik postaje vlasnik.
3. **Vercel** → *Add New Project* → uvezi ovaj repozitorij → upiši varijable iz `.env.example` (adresa aplikacije se prepoznaje sama) → *Deploy*.
4. **Supabase** → Authentication → URL Configuration → *Site URL* = adresa s Vercela.
5. **Rentlio** → napravi novi API ključ (upiši ga samo u Vercel) i dodaj webhook na `https://<adresa>/api/rentlio/webhook` s tokenom iz `RENTLIO_WEBHOOK_TOKEN`.
6. U aplikaciji: **Objekti** → za svaki apartman odaberi Rentlio jedinicu → **Postavke** → *Sinkroniziraj sada*.

## Razvoj

```bash
cp .env.example .env.local   # upiši vrijednosti
npm install
npm run dev
```

Promjene baze idu kao nove datoteke u `supabase/migrations/` (npr. `0002_….sql`).
