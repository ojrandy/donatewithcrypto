"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import { Loader2 } from "@/components/admin/icons";
import type { FormState } from "@/app/admin/actions";
import { cx } from "@/lib/format";
import { useFormAction } from "../use-form-action";

const PendingContext = createContext(false);

/** Wraps a server action with inline success / error feedback; keeps input on errors. */
export function AdminForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, onSubmit, pending] = useFormAction(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} onSubmit={onSubmit} className={className}>
      <PendingContext value={pending}>{children}</PendingContext>
      {state?.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={cx(
            "mt-4 rounded-lg px-3.5 py-2.5 text-sm font-medium",
            state.ok ? "bg-success-bg text-success" : "bg-danger-bg text-danger",
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "dark",
  className,
  confirm,
}: {
  children: React.ReactNode;
  variant?: "dark" | "primary" | "ghost" | "danger";
  className?: string;
  confirm?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={cx(
        "btn px-4 py-2.5 text-sm",
        variant === "dark" && "btn-dark",
        variant === "primary" && "btn-primary",
        variant === "ghost" && "btn-ghost",
        variant === "danger" && "bg-danger text-white hover:bg-danger/90",
        className,
      )}
    >
      {pending && <Loader2 size={15} className="animate-spin" />}
      {children}
    </button>
  );
}
