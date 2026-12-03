import Image from "next/image";
import { asc } from "drizzle-orm";
import { ShieldAlert } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle } from "@/components/admin/ui";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { saveCoin } from "../../actions";
import { dateTime } from "@/lib/format";

export default async function WalletsPage() {
  await requireAdmin();
  const db = await getDb();
  const coins = await db.select().from(schema.coins).orderBy(asc(schema.coins.sort));
  return (
    <>
      <PageTitle title="Receiving wallets" sub="Turn each coin on or off. A coin can only be on once it has a wallet address; donors see only the coins that are on." />
      <p className="mb-6 flex gap-3 rounded-2xl border border-amber/40 bg-warn-bg p-4 text-sm text-ink-2">
        <ShieldAlert className="shrink-0 text-warn" size={20} />
        <span>
          Turning a coin on, or changing its address, redirects every new donation for that coin. You must re-enter your
          password, and a security notice is emailed to the organization inbox. Double-check each character, and send a
          small test amount, before saving. At least one coin must stay on.
        </span>
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {coins.map((c) => (
          <AdminForm key={c.key} action={saveCoin} className="rounded-2xl border border-line bg-white p-5">
            <input type="hidden" name="key" value={c.key} />
            <div className="flex items-center gap-3">
              <Image src={`/coins/${c.key}.png`} alt="" width={32} height={32} className="rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">
                  {c.label} <span className="font-normal text-muted">({c.ticker})</span>
                </p>
                <p className="text-xs text-muted">{c.networkFull}</p>
              </div>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" name="enabled" defaultChecked={c.enabled} className="accent-[#0E1A3A]" /> {c.enabled ? "On" : "Off"}
              </label>
            </div>
            <label className="label mt-4" htmlFor={`addr-${c.key}`}>
              Address
            </label>
            <input
              id={`addr-${c.key}`}
              name="address"
              defaultValue={c.address}
              placeholder={`Paste the ${c.label} wallet address to turn it on`}
              spellCheck={false}
              autoComplete="off"
              className="field font-mono text-sm"
            />
            <p className="mt-1 text-xs text-muted">
              {c.enabled ? "Shown to donors." : c.address ? "Off: donors can’t pick this coin. Tick the box and save to turn it on." : "Off: add an address, tick the box and save to turn it on."}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input name="password" type="password" required placeholder="Your password to confirm" autoComplete="current-password" className="field py-2.5 text-sm" />
              <SubmitButton>Save</SubmitButton>
            </div>
            <p className="mt-2 text-xs text-muted">Last changed {dateTime(c.updatedAt)}</p>
          </AdminForm>
        ))}
      </div>
    </>
  );
}
