import type { Metadata } from "next";
import { Lock, Mail, ShieldCheck } from "@/components/admin/icons";
import { LogoMark } from "@/components/logo";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { login } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="adm-shell w-full max-w-[430px] overflow-hidden">
        <div className="relative bg-[image:var(--grad-navy)] px-8 pb-9 pt-8 text-white sm:px-10">
          <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -right-8 -top-10 h-44 w-44 text-white/[0.07]">
            <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="100" cy="100" r="60" fill="currentColor" />
          </svg>
          <div className="relative flex items-center gap-2.5">
            <LogoMark light className="h-9 w-9" />
            <span className="text-xl font-extrabold tracking-tight">
              Donate<span className="text-amber">Crypto</span>
            </span>
          </div>
          <h1 className="relative mt-7 text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="relative mt-1 text-sm text-white/65">Sign in to manage donations, causes and messages.</p>
        </div>
        <div className="p-8 sm:p-10">
        <AdminForm action={login} className="mt-7 space-y-4">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input id="email" name="email" type="email" required autoComplete="username" placeholder="you@organisation.org" className="field !pl-10" />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input id="password" name="password" type="password" required autoComplete="current-password" placeholder="••••••••••••" className="field !pl-10" />
            </div>
          </div>
          <SubmitButton variant="primary" className="w-full !py-3">
            Sign in
          </SubmitButton>
        </AdminForm>

        <p className="mt-7 flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck size={14} /> Staff access only · activity is logged
        </p>
        </div>
      </div>
    </div>
  );
}
