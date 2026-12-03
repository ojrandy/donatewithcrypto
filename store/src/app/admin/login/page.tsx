import type { Metadata } from "next";
import { ActionForm } from "../../../components/action-form.tsx";
import { loginAction } from "../actions.ts";

export const metadata: Metadata = { title: "Admin sign in" };

export default function Login() {
  return (
    <>
      <h1>Admin sign in</h1>
      <div className="card" style={{ maxWidth: 380 }}>
        <ActionForm action={loginAction} submit="Sign in">
          <label>ID<input name="id" required autoComplete="username" /></label>
          <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        </ActionForm>
      </div>
    </>
  );
}
