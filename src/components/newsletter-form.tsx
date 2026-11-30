"use client";

import { useFormAction } from "./use-form-action";
import { subscribe, type ActionResult } from "@/app/actions";

export function NewsletterForm() {
  const [state, onSubmit, pending] = useFormAction<ActionResult | null>(subscribe, null);
  if (state?.ok) {
    return <p className="rounded-xl bg-white/10 px-4 py-3 text-sm text-white">Thanks — you’re subscribed.</p>;
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row">
      <label htmlFor="nl-email" className="sr-only">
        Email address
      </label>
      <input
        id="nl-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
        className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-3 text-white placeholder:text-white/50 focus:border-amber focus:outline-none"
      />
      <input type="text" name="hp" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Subscribing…" : "Subscribe"}
      </button>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-amber-2 sm:basis-full">
          {state.error}
        </p>
      )}
    </form>
  );
}
