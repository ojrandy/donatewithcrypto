"use client";

// Live footer newsletter form (P-03): markup/classes from footer.dcf-root; submits to our `subscribe`
// action (F-05) instead of WordPress admin-ajax. The honeypot keeps our field name `hp`.
import { useRef, useState } from "react";
import { useFormAction } from "./use-form-action";
import { subscribe, type ActionResult } from "@/app/actions";

export function NewsletterForm() {
  const [state, dispatchSubmit, pending] = useFormAction<ActionResult | null>(subscribe, null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  let msg = "";
  let ok = false;
  if (clientError) msg = clientError;
  else if (state?.ok) [msg, ok] = ["Thanks — you’re subscribed.", true];
  else if (state && !state.ok) msg = state.error;

  return (
    <form
      className="dcf-newsletter-form"
      id="dcfNewsletterForm"
      noValidate
      onSubmit={(e) => {
        const input = inputRef.current;
        if (input && (!input.value.trim() || !input.checkValidity())) {
          e.preventDefault();
          setClientError("Please enter a valid email address.");
          input.focus();
          return;
        }
        setClientError(null);
        setSubmitted((n) => n + 1);
        dispatchSubmit(e);
      }}
    >
      <label htmlFor="dcfNewsletterEmail" className="dcf-sr-only">
        Email address
      </label>
      <input
        ref={inputRef}
        key={state?.ok ? `done-${submitted}` : "email"}
        type="email"
        name="email"
        placeholder="you@example.com"
        id="dcfNewsletterEmail"
        autoComplete="email"
        required
      />
      <div className="dcf-hp" aria-hidden="true">
        <label htmlFor="dcfNewsletterHp">Leave this field empty</label>
        <input type="text" name="hp" id="dcfNewsletterHp" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Subscribe"}
      </button>
      <p
        className={`dcf-nl-status${msg ? (ok ? " dcf-ok" : " dcf-err") : ""}`}
        id="dcfNewsletterStatus"
        role={msg && !ok ? "alert" : "status"}
        aria-live="polite"
      >
        {msg}
      </p>
    </form>
  );
}
