import Link from "next/link";
import { currentAdmin } from "../../server/admin-auth.ts";
import { logoutAction } from "./actions.ts";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await currentAdmin();
  return (
    <>
      {admin && (
        <nav className="row card" aria-label="Admin">
          <Link href="/admin/">Orders</Link>
          <Link href="/admin/products/">Products</Link>
          <Link href="/admin/payments/">Payment methods</Link>
          <form action={logoutAction} style={{ marginLeft: "auto" }}>
            <button className="btn ghost" type="submit">Sign out ({admin})</button>
          </form>
        </nav>
      )}
      {children}
    </>
  );
}
