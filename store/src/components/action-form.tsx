"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionState } from "../server/run.ts";

/** A form wired to a server action that shows its error or success message under the fields. */
export function ActionForm({
  action,
  submit,
  children,
  className,
  danger,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submit: string;
  children?: ReactNode;
  className?: string;
  danger?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className ?? "stack"}>
      {children}
      <div className="row">
        <button type="submit" disabled={pending} className={danger ? "btn danger" : "btn"}>
          {pending ? "Working…" : submit}
        </button>
        {state?.error && (
          <p role="alert" className="msg err">
            {state.error}
          </p>
        )}
        {state?.ok && !state.error && (
          <p role="status" className="msg ok">
            {state.ok}
          </p>
        )}
      </div>
    </form>
  );
}
