"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import { submitApplication, submitContact, type ActionResult } from "@/app/actions";
import { contactTopics } from "@/lib/site";
import { useFormAction } from "./use-form-action";

function Success({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="rounded-2xl border border-success/20 bg-success-bg p-6">
      <p className="flex items-center gap-2 text-lg font-bold text-success">
        <CheckCircle2 size={22} /> {title}
      </p>
      <p className="mt-2 text-ink-2">{text}</p>
    </div>
  );
}

function ErrorBox({ state }: { state: ActionResult | null }) {
  if (!state || state.ok) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-bg p-3.5 text-sm font-medium text-danger">
      {state.error}
    </p>
  );
}

const req = <span className="text-danger">*</span>;
const opt = <span className="font-normal text-muted">(optional)</span>;

export function ContactForm() {
  const [state, onSubmit, pending] = useFormAction<ActionResult | null>(submitContact, null);
  if (state?.ok) {
    return <Success title="Message sent" text="Thanks — it’s in our support inbox. We typically reply within 1–2 business days." />;
  }
  const bad = (f: string) => (state && !state.ok && state.field === f ? true : undefined);
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="label">
            Name {req}
          </label>
          <input id="c-name" name="name" required autoComplete="name" className="field" aria-invalid={bad("name")} />
        </div>
        <div>
          <label htmlFor="c-email" className="label">
            Email {req}
          </label>
          <input id="c-email" name="email" type="email" required autoComplete="email" className="field" aria-invalid={bad("email")} />
        </div>
      </div>
      <div>
        <label htmlFor="c-topic" className="label">
          What’s this about?
        </label>
        <select id="c-topic" name="topic" className="field" defaultValue={contactTopics[0]}>
          {contactTopics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="c-msg" className="label">
          Message {req}
        </label>
        <textarea id="c-msg" name="message" required rows={6} maxLength={5000} className="field resize-y" aria-invalid={bad("message")} />
        <p className="mt-1.5 text-sm text-muted">
          About a donation? Include your reference (DC-…) or transaction ID so we can find it quickly.
        </p>
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <ErrorBox state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}

export function ApplicationForm({ categories }: { categories: string[] }) {
  const [state, onSubmit, pending] = useFormAction<ActionResult | null>(submitApplication, null);
  if (state?.ok) {
    return (
      <Success
        title="Application received"
        text="Thanks for applying. We’ve emailed you a confirmation. Reviews usually take two to three weeks, and we’ll be in touch if we need anything else."
      />
    );
  }
  const bad = (f: string) => (state && !state.ok && state.field === f ? true : undefined);
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="a-org" className="label">
            Organization name {req}
          </label>
          <input id="a-org" name="orgName" required autoComplete="organization" className="field" aria-invalid={bad("orgName")} />
        </div>
        <div>
          <label htmlFor="a-country" className="label">
            Country of registration {req}
          </label>
          <input id="a-country" name="country" required autoComplete="country-name" className="field" aria-invalid={bad("country")} />
        </div>
        <div>
          <label htmlFor="a-reg" className="label">
            Registration number / EIN {opt}
          </label>
          <input id="a-reg" name="registration" className="field" />
        </div>
        <div>
          <label htmlFor="a-web" className="label">
            Website {opt}
          </label>
          <input id="a-web" name="website" type="url" inputMode="url" placeholder="https://" className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="a-cat" className="label">
            Cause category
          </label>
          <select id="a-cat" name="category" className="field" defaultValue="">
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
            <option>Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="a-name" className="label">
            Your name {req}
          </label>
          <input id="a-name" name="contactName" required autoComplete="name" className="field" aria-invalid={bad("contactName")} />
        </div>
        <div>
          <label htmlFor="a-email" className="label">
            Email {req}
          </label>
          <input id="a-email" name="email" type="email" required autoComplete="email" className="field" aria-invalid={bad("email")} />
        </div>
      </div>
      <div>
        <label htmlFor="a-desc" className="label">
          Describe the cause and how donations would be used {req}
        </label>
        <textarea id="a-desc" name="description" required rows={6} maxLength={6000} className="field resize-y" aria-invalid={bad("description")} />
      </div>
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <ErrorBox state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        {pending ? "Submitting…" : "Submit application"}
      </button>
      <p className="text-sm text-muted">Takes about five minutes. No cost to apply, and we never take a cut of what’s raised.</p>
    </form>
  );
}
