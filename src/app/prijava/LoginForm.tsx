"use client";
import { useActionState } from "react";
import { sendCode, verifyCode, type LoginState } from "./actions";

export function LoginForm() {
  const [emailState, sendAction, sending] = useActionState<LoginState, FormData>(sendCode, { step: "email", email: "" });
  const [codeState, verifyAction, verifying] = useActionState<LoginState, FormData>(verifyCode, { step: "code", email: "" });

  if (emailState.step === "code") {
    return (
      <form action={verifyAction} className="flex flex-col gap-4">
        <p className="text-sm text-muted">{emailState.info}</p>
        <input type="hidden" name="email" value={emailState.email} />
        <label className="label">
          Kod iz e-maila
          <input name="code" inputMode="numeric" autoComplete="one-time-code" className="field tracking-[4px] text-lg" required />
        </label>
        {codeState.error && <p role="alert" className="text-sm text-rust">{codeState.error}</p>}
        <button className="btn-primary" disabled={verifying}>{verifying ? "Provjeravam…" : "Prijavi se"}</button>
      </form>
    );
  }

  return (
    <form action={sendAction} className="flex flex-col gap-4">
      <label className="label">
        E-mail
        <input name="email" type="email" autoComplete="email" defaultValue={emailState.email} className="field" required />
      </label>
      {emailState.error && <p role="alert" className="text-sm text-rust">{emailState.error}</p>}
      <button className="btn-primary" disabled={sending}>{sending ? "Šaljem…" : "Pošalji kod za prijavu"}</button>
      <p className="text-[13px] text-muted leading-relaxed">Bez lozinke: na e-mail stiže kod (i poveznica) kojim se prijavljuješ.</p>
    </form>
  );
}
