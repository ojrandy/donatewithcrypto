import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { login } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card p-7">
          <h1 className="text-xl font-bold text-ink">Dashboard sign in</h1>
          <p className="mt-1 text-sm text-muted">Staff access only.</p>
          <AdminForm action={login} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input id="email" name="email" type="email" required autoComplete="username" className="field" />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
            </div>
            <SubmitButton variant="dark" className="w-full py-3">
              Sign in
            </SubmitButton>
          </AdminForm>
        </div>
      </div>
    </div>
  );
}
