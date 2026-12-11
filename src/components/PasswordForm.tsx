"use client";
import { useActionState } from "react";
import { changePassword } from "@/app/prijava/actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="flex gap-2 items-end flex-wrap">
      <label className="label flex-1 min-w-[180px]">Nova lozinka
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
      </label>
      <button className="btn-outline min-h-[44px]" disabled={pending}>{pending ? "…" : "Promijeni"}</button>
      {state.error && <p role="alert" className="text-sm text-rust m-0 w-full">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-sage m-0 w-full">{state.ok}</p>}
    </form>
  );
}
