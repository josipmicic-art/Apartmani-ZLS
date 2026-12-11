"use client";
import { useActionState, useState } from "react";
import { sendCode, signInPassword, verifyCode, type LoginState } from "./actions";

export function LoginForm() {
  const [mode, setMode] = useState<"password" | "code">("password");
  const [pwState, pwAction, pwPending] = useActionState<LoginState, FormData>(signInPassword, { step: "email", email: "" });
  const [emailState, sendAction, sending] = useActionState<LoginState, FormData>(sendCode, { step: "email", email: "" });
  const [codeState, verifyAction, verifying] = useActionState<LoginState, FormData>(verifyCode, { step: "code", email: "" });

  if (mode === "password") {
    return (
      <form action={pwAction} className="flex flex-col gap-4">
        <label className="label">E-mail
          <input name="email" type="email" autoComplete="email" defaultValue={pwState.email} className="field" required />
        </label>
        <label className="label">Lozinka
          <input name="password" type="password" autoComplete="current-password" className="field" required />
        </label>
        {pwState.error && <p role="alert" className="text-sm text-rust m-0">{pwState.error}</p>}
        <button className="btn-primary" disabled={pwPending}>{pwPending ? "Prijavljujem…" : "Prijavi se"}</button>
        <button type="button" onClick={() => setMode("code")} className="text-sm text-olive-dark underline min-h-[44px]">
          Zaboravio si lozinku? Prijavi se kodom s e-maila
        </button>
      </form>
    );
  }

  if (emailState.step === "code") {
    return (
      <form action={verifyAction} className="flex flex-col gap-4">
        <p className="text-sm text-muted m-0">{emailState.info}</p>
        <input type="hidden" name="email" value={emailState.email} />
        <label className="label">Kod iz e-maila
          <input name="code" inputMode="numeric" autoComplete="one-time-code" className="field tracking-[4px] text-lg" required />
        </label>
        {codeState.error && <p role="alert" className="text-sm text-rust m-0">{codeState.error}</p>}
        <button className="btn-primary" disabled={verifying}>{verifying ? "Provjeravam…" : "Prijavi se"}</button>
      </form>
    );
  }

  return (
    <form action={sendAction} className="flex flex-col gap-4">
      <label className="label">E-mail
        <input name="email" type="email" autoComplete="email" defaultValue={emailState.email} className="field" required />
      </label>
      {emailState.error && <p role="alert" className="text-sm text-rust m-0">{emailState.error}</p>}
      <button className="btn-primary" disabled={sending}>{sending ? "Šaljem…" : "Pošalji kod za prijavu"}</button>
      <p className="text-[13px] text-muted leading-relaxed m-0">Na e-mail stiže kod (i poveznica) kojim se prijavljuješ bez lozinke.</p>
      <button type="button" onClick={() => setMode("password")} className="text-sm text-olive-dark underline min-h-[44px]">Natrag na prijavu lozinkom</button>
    </form>
  );
}
