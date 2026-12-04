import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, ne, and, inArray } from "drizzle-orm";
import { ArrowLeft, ExternalLink } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Panel, StatusPill } from "@/components/admin/ui";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { confirmDonation, rejectDonation, reopenDonation, resendReceipt, saveDonationNote } from "../../../actions";
import { dateTime, money2 } from "@/lib/format";
import { explorerUrl } from "@/lib/txid";

export default async function DonationDetail({ params }: PageProps<"/admin/donations/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await getDb();
  const [d] = await db.select().from(schema.donations).where(eq(schema.donations.id, id));
  if (!d) notFound();
  const [coin] = await db.select().from(schema.coins).where(eq(schema.coins.key, d.coinKey));
  const proofs = await db
    .select({ id: schema.donationProofs.id, mime: schema.donationProofs.mime, size: schema.donationProofs.size, sha256: schema.donationProofs.sha256, createdAt: schema.donationProofs.createdAt })
    .from(schema.donationProofs)
    .where(eq(schema.donationProofs.donationId, d.id))
    .orderBy(asc(schema.donationProofs.createdAt));
  // The same image sent for a different donation deserves a second look.
  const reused = proofs.length
    ? new Set(
        (
          await db
            .selectDistinct({ sha: schema.donationProofs.sha256 })
            .from(schema.donationProofs)
            .where(and(inArray(schema.donationProofs.sha256, proofs.map((p) => p.sha256)), ne(schema.donationProofs.donationId, d.id)))
        ).map((r) => r.sha),
      )
    : new Set<string>();
  const total = Number(d.amountUsd) * (d.amplify ? 1.05 : 1);
  const walletChanged = coin && coin.address !== d.address;

  return (
    <>
      <Link href="/admin/donations/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> All donations
      </Link>
      <PageTitle title={d.reference} sub={<>Submitted {dateTime(d.createdAt)}</>} actions={<StatusPill status={d.status} />} />

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Panel title="Transaction">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                ["Cause", <Link key="c" href={`/cause/${d.causeSlug}/`} target="_blank" className="link">{d.causeName}</Link>],
                ["Amount entered", `${money2(d.amountUsd)}${d.amplify ? ` + 5% Amplify = ${money2(total)}` : ""}`],
                ["Frequency", d.frequency === "monthly" ? "Monthly (reminder)" : "One-time"],
                ["Coin / network", coin ? `${coin.label} — ${coin.networkFull}` : d.coinKey],
                ["Sent to address", <span key="a" className="break-all font-mono text-xs">{d.address}</span>],
                ["Donor email", d.email ?? "— (anonymous)"],
              ].map(([k, v]) => (
                <div key={String(k)}>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
                  <dd className="mt-1 text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 rounded-xl border border-line bg-paper p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Transaction ID</p>
              <p className="mt-1 break-all font-mono text-sm text-ink">{d.txid}</p>
              {coin && (
                <a href={explorerUrl(coin.explorer, d.txid)} target="_blank" rel="noopener noreferrer" className="btn btn-dark mt-3 px-4 py-2 text-sm">
                  Open in block explorer <ExternalLink size={15} />
                </a>
              )}
            </div>
            {walletChanged && (
              <p className="mt-4 rounded-lg bg-warn-bg p-3 text-sm text-warn">
                Heads up: the {coin.label} wallet has changed since this donation was submitted. Verify against the address above.
              </p>
            )}
            {d.message && (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Donor message</p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl bg-cream p-4 text-sm text-ink-2">{d.message}</p>
              </div>
            )}
          </Panel>

          <Panel title={`Donor screenshots${proofs.length ? ` (${proofs.length})` : ""}`}>
            {proofs.length === 0 ? (
              <p className="text-sm text-muted">The donor hasn’t sent a screenshot. Verify with the transaction ID above.</p>
            ) : (
              <div className="space-y-4">
                {proofs.map((p) => (
                  <figure key={p.id} className="rounded-xl border border-line bg-paper p-3">
                    <a href={`/admin/donations/${d.id}/proof/${p.id}/`} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin-only image served from the database */}
                      <img src={`/admin/donations/${d.id}/proof/${p.id}/`} alt="Screenshot sent by the donor" className="max-h-[480px] w-full rounded-lg object-contain" />
                    </a>
                    <figcaption className="mt-2 text-xs text-muted">
                      Sent {dateTime(p.createdAt)} · {(p.size / 1024).toFixed(0)} KB · click to open full size
                    </figcaption>
                    {reused.has(p.sha256) && (
                      <p className="mt-2 rounded-lg bg-warn-bg p-2 text-sm text-warn">This exact image was also sent for a different donation. Check it carefully.</p>
                    )}
                  </figure>
                ))}
                <p className="text-xs text-muted">A screenshot can be edited. Always confirm amount and recipient in the block explorer before confirming.</p>
              </div>
            )}
          </Panel>

          <Panel title="Verification checklist">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
              <li>Open the transaction in the block explorer (compare it with the donor’s screenshot, if one was sent).</li>
              <li>
                Check the recipient is our {coin?.label ?? ""} address (<span className="font-mono">{d.address.slice(0, 10)}…</span>) on {coin?.network ?? "the right network"}.
              </li>
              <li>Check it has enough confirmations and note the exact amount of crypto received.</li>
              <li>Enter the crypto amount and its USD value at receipt, then confirm.</li>
            </ol>
          </Panel>

          <Panel title="Internal notes">
            <AdminForm action={saveDonationNote} className="space-y-3">
              <input type="hidden" name="id" value={d.id} />
              <div>
                <label className="label" htmlFor="email">
                  Donor email (for receipt)
                </label>
                <input id="email" name="email" type="email" defaultValue={d.email ?? ""} className="field text-sm" />
              </div>
              <div>
                <label className="label" htmlFor="note">
                  Note (not shown to donor)
                </label>
                <textarea id="note" name="adminNote" rows={3} defaultValue={d.adminNote ?? ""} className="field text-sm" />
              </div>
              <SubmitButton variant="ghost">Save notes</SubmitButton>
            </AdminForm>
          </Panel>
        </div>

        <div className="space-y-6">
          {d.status !== "confirmed" ? (
            <Panel title="Confirm donation" className="border-success/30">
              <AdminForm action={confirmDonation} className="space-y-4">
                <input type="hidden" name="id" value={d.id} />
                <div>
                  <label className="label" htmlFor="crypto">
                    Crypto received ({coin?.ticker ?? d.coinKey.toUpperCase()})
                  </label>
                  <input id="crypto" name="cryptoAmount" required inputMode="decimal" placeholder="e.g. 0.00154" className="field font-mono" />
                </div>
                <div>
                  <label className="label" htmlFor="usd">
                    USD value at receipt
                  </label>
                  <input id="usd" name="confirmedUsd" required type="number" step="0.01" min="0" defaultValue={total.toFixed(2)} className="field" />
                  <p className="mt-1 text-xs text-muted">Added to the cause’s total and the site-wide “donated” figure.</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="sendReceipt" defaultChecked={!!d.email} disabled={!d.email} className="accent-[#0E1A3A]" />
                  Email the official receipt {!d.email && <span className="text-muted">(no email on file)</span>}
                </label>
                <SubmitButton variant="primary" className="w-full">
                  Confirm donation
                </SubmitButton>
              </AdminForm>
            </Panel>
          ) : (
            <Panel title="Confirmed">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Crypto received</dt>
                  <dd className="font-mono">{d.cryptoAmount}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">USD value</dt>
                  <dd>{money2(d.confirmedUsd)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Confirmed</dt>
                  <dd>{dateTime(d.confirmedAt)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Receipt sent</dt>
                  <dd>{d.receiptSentAt ? dateTime(d.receiptSentAt) : "Not yet"}</dd>
                </div>
              </dl>
              {d.email && (
                <AdminForm action={resendReceipt} className="mt-4">
                  <input type="hidden" name="id" value={d.id} />
                  <SubmitButton variant="ghost" className="w-full">
                    {d.receiptSentAt ? "Resend receipt" : "Send receipt"}
                  </SubmitButton>
                </AdminForm>
              )}
            </Panel>
          )}

          {d.status !== "rejected" && (
            <Panel title="Can’t verify it?">
              <AdminForm action={rejectDonation} className="space-y-3">
                <input type="hidden" name="id" value={d.id} />
                <textarea name="adminNote" rows={2} placeholder="Reason (e.g. wrong network, TXID not found)" className="field text-sm" />
                {d.email && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="notify" className="accent-[#0E1A3A]" /> Email the donor about it
                  </label>
                )}
                <SubmitButton variant="danger" confirm="Mark this donation as not verified?">
                  Mark as not verified
                </SubmitButton>
              </AdminForm>
            </Panel>
          )}

          {d.status !== "pending" && (
            <AdminForm action={reopenDonation}>
              <input type="hidden" name="id" value={d.id} />
              <SubmitButton variant="ghost" className="w-full" confirm="Move back to pending? Confirmed totals will be reversed.">
                Move back to pending
              </SubmitButton>
            </AdminForm>
          )}
        </div>
      </div>
    </>
  );
}
