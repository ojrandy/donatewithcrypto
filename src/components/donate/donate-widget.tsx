"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, Copy, Info, Loader2, Printer, Search, X,
} from "lucide-react";
import type { DonateData } from "@/lib/data";
import { normalizeTxid, txidProblem } from "@/lib/txid";
import { cx, money2 } from "@/lib/format";
import { addReceiptEmail, submitDonation } from "@/app/actions";
import { CategoryIcon } from "../ui";

type Coin = DonateData["coins"][number];
type Cause = DonateData["causes"][number];
type Step = "cause" | "amount" | "send" | "confirm" | "done";

const PRESETS = [25, 50, 100, 250, 500, 1000];
const STEPS: { key: Step; label: string }[] = [
  { key: "cause", label: "Cause" },
  { key: "amount", label: "Amount" },
  { key: "send", label: "Send" },
  { key: "confirm", label: "Confirm" },
];

export function DonateWidget({ data, compact = false }: { data: DonateData; compact?: boolean }) {
  const params = useSearchParams();
  const initial = params.get("cause");
  const bySlug = useMemo(() => new Map(data.causes.map((c) => [c.slug, c])), [data.causes]);
  const catBySlug = useMemo(() => new Map(data.categories.map((c) => [c.slug, c])), [data.categories]);
  const countryBySlug = useMemo(() => new Map(data.countries.map((c) => [c.slug, c])), [data.countries]);

  const [step, setStep] = useState<Step>(initial && bySlug.has(initial) ? "amount" : "cause");
  const [cause, setCause] = useState<Cause | null>(initial ? bySlug.get(initial) ?? null : null);
  const [amount, setAmount] = useState("100");
  const [frequency, setFrequency] = useState<"one_time" | "monthly">("one_time");
  const [amplify, setAmplify] = useState(false);
  const [coin, setCoin] = useState<Coin | null>(null);
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<{ reference: string; createdAt: string; hadEmail: boolean } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  // If the ?cause= param changes while mounted (client navigation), preselect it.
  const [seenParam, setSeenParam] = useState(initial);
  if (initial !== seenParam) {
    setSeenParam(initial);
    if (initial && bySlug.has(initial)) {
      setCause(bySlug.get(initial)!);
      setStep("amount");
    }
  }

  const go = (s: Step) => {
    setStep(s);
    requestAnimationFrame(() => {
      const el = top.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const amountNum = Number(amount);
  const total = amplify ? amountNum * 1.05 : amountNum;
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div ref={top} id="donate-widget" className="card scroll-mt-24 overflow-hidden">
      {step !== "done" && (
        <ol className="flex border-b border-line bg-cream/50 text-xs font-semibold sm:text-sm" aria-label="Donation steps">
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              aria-current={i === stepIndex ? "step" : undefined}
              className={cx(
                "flex flex-1 items-center justify-center gap-2 px-2 py-3.5",
                i === stepIndex ? "text-ink" : i < stepIndex ? "text-success" : "text-faint",
              )}
            >
              <span
                className={cx(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.7rem]",
                  i === stepIndex ? "bg-navy text-white" : i < stepIndex ? "bg-success text-white" : "bg-sand text-muted",
                )}
              >
                {i < stepIndex ? <Check size={13} strokeWidth={3} /> : i + 1}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </li>
          ))}
        </ol>
      )}

      <div className={cx("p-5 sm:p-8", compact && "sm:p-7")}>
        {cause && step !== "cause" && step !== "done" && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-line bg-paper p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your gift goes to</p>
              <p className="mt-1 font-bold text-ink">{cause.name}</p>
              <p className="text-sm text-muted">
                {catBySlug.get(cause.cat)?.name} · {countryBySlug.get(cause.country)?.name}
                {cause.partner ? ` · ${cause.partner}` : ""}
              </p>
            </div>
            {step === "amount" && (
              <button type="button" onClick={() => go("cause")} className="link shrink-0 text-sm">
                Change
              </button>
            )}
          </div>
        )}

        {step === "cause" && (
          <CauseStep
            data={data}
            catBySlug={catBySlug}
            countryBySlug={countryBySlug}
            onPick={(c) => {
              setCause(c);
              go("amount");
            }}
          />
        )}

        {step === "amount" && cause && (
          <AmountStep
            data={data}
            amount={amount}
            setAmount={setAmount}
            frequency={frequency}
            setFrequency={setFrequency}
            amplify={amplify}
            setAmplify={setAmplify}
            coin={coin}
            setCoin={setCoin}
            email={email}
            setEmail={setEmail}
            onNext={() => go("send")}
          />
        )}

        {step === "send" && coin && (
          <SendStep coin={coin} total={total} amplify={amplify} onBack={() => go("amount")} onNext={() => go("confirm")} />
        )}

        {step === "confirm" && coin && cause && (
          <ConfirmStep
            coin={coin}
            email={email}
            setEmail={setEmail}
            requireEmail={frequency === "monthly"}
            onBack={() => go("send")}
            submit={async (txid, message) => {
              const res = await submitDonation({
                causeSlug: cause.slug,
                amountUsd: amountNum,
                frequency,
                amplify,
                coinKey: coin.key,
                txid,
                email,
                message,
              });
              if (res.ok) {
                setResult({ reference: res.reference, createdAt: res.createdAt, hadEmail: !!email.trim() });
                go("done");
              }
              return res;
            }}
          />
        )}

        {step === "done" && result && cause && coin && (
          <DoneStep
            result={result}
            cause={cause}
            coin={coin}
            total={total}
            onAnother={() => {
              setResult(null);
              setCause(null);
              setCoin(null);
              go("cause");
            }}
          />
        )}
      </div>
    </div>
  );
}

/* =============================================================================== step 1 */

function CauseStep({
  data,
  catBySlug,
  countryBySlug,
  onPick,
}: {
  data: DonateData;
  catBySlug: Map<string, DonateData["categories"][number]>;
  countryBySlug: Map<string, DonateData["countries"][number]>;
  onPick: (c: Cause) => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [country, setCountry] = useState("");
  const [limit, setLimit] = useState(8);
  const searchId = useId();

  const countriesWithCauses = useMemo(() => {
    const used = new Set(data.causes.map((c) => c.country));
    return data.countries.filter((c) => used.has(c.slug));
  }, [data]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.causes.filter((c) => {
      if (cat && c.cat !== cat) return false;
      if (country && c.country !== country) return false;
      if (!needle) return true;
      const hay = `${c.name} ${c.desc} ${c.partner ?? ""} ${countryBySlug.get(c.country)?.name ?? ""} ${catBySlug.get(c.cat)?.name ?? ""}`.toLowerCase();
      return needle.split(/\s+/).every((w) => hay.includes(w));
    });
  }, [q, cat, country, data.causes, catBySlug, countryBySlug]);


  return (
    <div id="dcStepBrowse">
      <h2 className="display text-2xl text-ink sm:text-3xl">Choose a cause</h2>
      <p className="mt-2 text-ink-2">Search {data.causes.length} vetted causes, or narrow by country and category.</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            Search causes
          </label>
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(8);
            }}
            placeholder="Try “clean water”, “Ukraine” or an organization…"
            className="field pl-10"
            autoComplete="off"
          />
        </div>
        <label className="sr-only" htmlFor={`${searchId}-country`}>
          Select country
        </label>
        <select id={`${searchId}-country`} value={country} onChange={(e) => {
            setCountry(e.target.value);
            setLimit(8);
          }} className="field">
          <option value="">All countries</option>
          {countriesWithCauses.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="scrollbar-none -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:px-8" role="group" aria-label="Filter by category">
        <button type="button" className="chip shrink-0" aria-pressed={!cat} onClick={() => {
          setCat("");
          setLimit(8);
        }}>
          All categories
        </button>
        {data.categories.map((c) => (
          <button
            key={c.slug}
            type="button"
            className="chip shrink-0"
            aria-pressed={cat === c.slug}
            onClick={() => {
              setCat(cat === c.slug ? "" : c.slug);
              setLimit(8);
            }}
          >
            <CategoryIcon svg={c.icon} className="h-4 w-4" />
            {c.name}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm text-muted" aria-live="polite">
        {results.length === 0 ? "No causes match that search." : `${results.length} cause${results.length === 1 ? "" : "s"}`}
      </p>
      <ul className="mt-3 grid gap-2.5">
        {results.slice(0, limit).map((c) => (
          <li key={c.slug}>
            <button
              type="button"
              onClick={() => onPick(c)}
              className="group flex w-full items-start gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-amber hover:shadow-card"
            >
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warn-bg text-amber-deep">
                <CategoryIcon svg={catBySlug.get(c.cat)?.icon ?? ""} className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-ink">{c.name}</span>
                <span className="mt-0.5 block text-sm text-muted">
                  {countryBySlug.get(c.country)?.name}
                  {c.partner ? ` · ${c.partner}` : ""}
                </span>
                <span className="mt-1.5 line-clamp-2 block text-sm leading-relaxed text-ink-2">{c.desc}</span>
              </span>
              <ArrowRight size={18} className="mt-2 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-amber-deep" />
            </button>
          </li>
        ))}
      </ul>
      {results.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + 12)} className="btn btn-ghost mt-4 w-full">
          Show more causes ({results.length - limit} more)
        </button>
      )}
    </div>
  );
}

/* =============================================================================== step 2 */

function AmountStep(props: {
  data: DonateData;
  amount: string;
  setAmount: (v: string) => void;
  frequency: "one_time" | "monthly";
  setFrequency: (v: "one_time" | "monthly") => void;
  amplify: boolean;
  setAmplify: (v: boolean) => void;
  coin: Coin | null;
  setCoin: (c: Coin) => void;
  email: string;
  setEmail: (v: string) => void;
  onNext: () => void;
}) {
  const { data, amount, setAmount, frequency, setFrequency, amplify, setAmplify, coin, setCoin, email, setEmail } = props;
  const [touched, setTouched] = useState(false);
  const n = Number(amount);
  const amountOk = Number.isFinite(n) && n >= 1;
  const emailOk = frequency === "one_time" || /^\S+@\S+\.\S+$/.test(email.trim());
  const ready = amountOk && emailOk && !!coin;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (ready) props.onNext();
      }}
      noValidate
    >
      <fieldset>
        <legend className="label">Donation amount (USD)</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className="chip justify-center py-2.5"
              aria-pressed={Number(amount) === p}
              onClick={() => setAmount(String(p))}
            >
              ${p.toLocaleString()}
            </button>
          ))}
        </div>
        <div className="relative mt-3">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted">$</span>
          <input
            type="number"
            inputMode="decimal"
            min={1}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-label="Custom amount in US dollars"
            aria-invalid={touched && !amountOk}
            className="field pl-8 text-lg font-semibold tabular"
          />
        </div>
        {touched && !amountOk && <p className="mt-1.5 text-sm text-danger">The minimum donation is $1.00.</p>}
        {n > 5000 && (
          <p className="mt-3 flex gap-2 rounded-xl bg-warn-bg p-3 text-sm text-ink-2">
            <Info size={18} className="mt-0.5 shrink-0 text-warn" />
            <span>
              US donors: the IRS treats crypto as property. If your gift is worth more than $5,000 and you plan to claim a
              deduction, you’ll generally need a qualified appraisal and IRS Form 8283 —{" "}
              <Link href="/contact/" className="link">
                contact us
              </Link>{" "}
              and we’ll help with our part of it.
            </span>
          </p>
        )}
      </fieldset>

      <fieldset className="mt-6">
        <legend className="label">Frequency</legend>
        <div className="inline-flex rounded-full border border-line bg-paper p-1">
          {(["one_time", "monthly"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={frequency === f}
              onClick={() => setFrequency(f)}
              className={cx(
                "rounded-full px-5 py-2 text-sm font-semibold transition",
                frequency === f ? "bg-navy text-white" : "text-ink-2 hover:text-ink",
              )}
            >
              {f === "one_time" ? "One-time" : "Monthly"}
            </button>
          ))}
        </div>
        {frequency === "monthly" && (
          <div className="mt-3">
            <label htmlFor="dc-freq-email" className="label">
              Email for monthly reminders
            </label>
            <input
              id="dc-freq-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={touched && !emailOk}
              className="field"
              placeholder="you@example.com"
            />
            <p className="mt-1.5 text-sm text-muted">
              Crypto can’t be charged automatically — we’ll email a reminder each month. Unsubscribe any time.
            </p>
            {touched && !emailOk && <p className="mt-1 text-sm text-danger">Enter an email for your monthly reminder.</p>}
          </div>
        )}
      </fieldset>

      <label className="mt-6 flex cursor-pointer gap-3 rounded-2xl border border-line bg-paper p-4 transition hover:border-line-2">
        <input
          type="checkbox"
          checked={amplify}
          onChange={(e) => setAmplify(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#0E1A3A]"
        />
        <span>
          <span className="font-semibold text-ink">Add 5% to the Amplify Fund</span>
          <span className="mt-1 block text-sm leading-relaxed text-muted">
            A small extra amount, pooled from everyone who opts in, and distributed proportionally across every cause on
            this site at the end of each month — so causes with fewer direct donors still get a boost. This is real donor
            money, not a matched gift from us.
          </span>
        </span>
      </label>

      <fieldset className="mt-6">
        <legend className="label">Pay with</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {data.coins.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={coin?.key === c.key}
              onClick={() => setCoin(c)}
              className={cx(
                "flex items-center gap-3 rounded-2xl border bg-white p-3 text-left transition",
                coin?.key === c.key ? "border-navy ring-2 ring-navy/15" : "border-line hover:border-line-2",
              )}
            >
              <Image src={`/coins/${c.key}.png`} alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{c.label}</span>
                <span className="block truncate text-xs text-muted">
                  {c.ticker} · {c.network}
                </span>
              </span>
            </button>
          ))}
        </div>
        {touched && !coin && <p className="mt-1.5 text-sm text-danger">Choose the cryptocurrency you’ll send.</p>}
      </fieldset>

      <div className="mt-8 flex flex-col-reverse items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          {amountOk ? (
            <>
              You’ll send <strong className="text-ink">{money2(amplify ? n * 1.05 : n)}</strong>
              {amplify ? " including Amplify" : ""} in {coin?.ticker ?? "crypto"}.
            </>
          ) : (
            "0% platform fee — network fees still apply."
          )}
        </p>
        <button type="submit" className="btn btn-primary">
          Get wallet address <ArrowRight size={18} />
        </button>
      </div>
    </form>
  );
}

/* =============================================================================== step 3 */

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked — the value is selectable */
        }
      }}
      className="btn btn-dark px-4 py-2.5 text-sm"
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? "Copied" : label}
    </button>
  );
}

function SendStep({
  coin,
  total,
  amplify,
  onBack,
  onNext,
}: {
  coin: Coin;
  total: number;
  amplify: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(coin.address, { margin: 1, width: 360, color: { dark: "#0E1A3A", light: "#FFFFFF" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [coin.address]);

  return (
    <div>
      <h2 className="display text-2xl text-ink sm:text-3xl">
        Send {money2(total)} in {coin.label}
      </h2>
      <p className="mt-2 text-ink-2">
        Send from any wallet or exchange to our verified {coin.ticker} address below{amplify ? " (includes your 5% Amplify gift)" : ""}.
        Use your exchange’s conversion to match the USD amount.
      </p>

      <div className="mt-5 flex gap-3 rounded-2xl border border-[#f3d9a8] bg-warn-bg p-4 text-sm text-ink-2">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warn" />
        <p>
          <strong className="text-ink">Send only on {coin.networkFull}.</strong> Coins sent on a different network can’t
          be recovered reliably. No memo or destination tag is needed.
        </p>
      </div>

      <div className="mt-6 grid items-center gap-6 sm:grid-cols-[200px_1fr]">
        <div className="mx-auto grid h-[200px] w-[200px] place-items-center rounded-2xl border border-line bg-white p-3">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code for our ${coin.label} wallet address`} width={176} height={176} />
          ) : (
            <Loader2 className="animate-spin text-faint" />
          )}
        </div>
        <div className="min-w-0">
          <p className="label">
            Our {coin.label} address ({coin.network})
          </p>
          <p className="break-all rounded-xl border border-line bg-paper p-3.5 font-mono text-[0.95rem] leading-relaxed text-ink select-all">
            {coin.address}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <CopyButton value={coin.address} label="Copy address" />
            <span className="text-xs text-muted">Copy it fresh each time — don’t reuse it from your history.</span>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" onClick={onBack} className="btn btn-ghost">
          <ArrowLeft size={18} /> Back
        </button>
        <button type="button" onClick={onNext} className="btn btn-primary">
          I’ve sent it — confirm donation <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}

/* =============================================================================== step 4 */

function ConfirmStep({
  coin,
  email,
  setEmail,
  requireEmail,
  onBack,
  submit,
}: {
  coin: Coin;
  email: string;
  setEmail: (v: string) => void;
  requireEmail: boolean;
  onBack: () => void;
  submit: (txid: string, message: string) => Promise<{ ok: boolean; error?: string; field?: string }>;
}) {
  const [txid, setTxid] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<{ text: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  const [hp, setHp] = useState("");

  const normalized = normalizeTxid(txid, coin.txFormat);
  const liveProblem = txid.trim().length > 8 ? txidProblem(normalized, coin) : "";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (hp) return;
        const problem = txidProblem(normalized, coin);
        if (problem) return setError({ text: problem, field: "txid" });
        if (requireEmail && !/^\S+@\S+\.\S+$/.test(email.trim())) {
          return setError({ text: "Add an email so we can send your monthly reminder.", field: "email" });
        }
        setError(null);
        start(async () => {
          const res = await submit(normalized, message);
          if (!res.ok) setError({ text: res.error ?? "Something went wrong. Please try again.", field: res.field });
        });
      }}
    >
      <h2 className="display text-2xl text-ink sm:text-3xl">Confirm your donation</h2>
      <p className="mt-2 text-ink-2">
        Paste the transaction ID (TXID or hash) from your wallet or exchange. We verify it on the blockchain and tie it to
        the cause you chose.{" "}
        <Link href="/guides/find-transaction-id/" target="_blank" className="link">
          Where do I find it?
        </Link>
      </p>

      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="dc-txid" className="label">
            Transaction ID (TXID) <span className="text-danger">*</span>
          </label>
          <input
            id="dc-txid"
            value={txid}
            onChange={(e) => setTxid(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={!!liveProblem || error?.field === "txid"}
            aria-describedby="dc-txid-help"
            className="field font-mono text-sm"
            placeholder={coin.txFormat === "evm" ? "0x…" : coin.txFormat === "sol" ? "5h3…" : "a1b2c3…"}
          />
          <p id="dc-txid-help" className={cx("mt-1.5 text-sm", liveProblem ? "text-danger" : "text-muted")}>
            {liveProblem || "Screenshots aren’t accepted — the TXID is how we find your transaction on-chain."}
          </p>
        </div>
        <div>
          <label htmlFor="dc-email" className="label">
            Email for your donation receipt {requireEmail ? <span className="text-danger">*</span> : <span className="font-normal text-muted">(optional)</span>}
          </label>
          <input
            id="dc-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error?.field === "email"}
            className="field"
            placeholder="you@example.com"
          />
          <p className="mt-1.5 text-sm text-muted">We email your official receipt with our EIN once the gift is verified.</p>
        </div>
        <div>
          <label htmlFor="dc-msg" className="label">
            Leave a message <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="dc-msg"
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="field resize-y"
          />
        </div>
        <input
          type="text"
          name="website"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
      </div>

      {error && (
        <p role="alert" className="mt-5 flex gap-2 rounded-xl bg-danger-bg p-3.5 text-sm text-danger">
          <X size={18} className="mt-0.5 shrink-0" />
          {error.text}
        </p>
      )}

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" onClick={onBack} className="btn btn-ghost" disabled={pending}>
          <ArrowLeft size={18} /> Back
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
          {pending ? "Submitting…" : "Submit confirmation"}
        </button>
      </div>
    </form>
  );
}

/* =============================================================================== step 5 */

function DoneStep({
  result,
  cause,
  coin,
  total,
  onAnother,
}: {
  result: { reference: string; createdAt: string; hadEmail: boolean };
  cause: Cause;
  coin: Coin;
  total: number;
  onAnother: () => void;
}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");

  return (
    <div className="print:p-0">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-success-bg text-success">
          <CheckCircle2 size={26} />
        </span>
        <div>
          <h2 className="display text-2xl text-ink sm:text-3xl">Thank you — your donation is submitted</h2>
          <p className="mt-2 text-ink-2">We’ve recorded your donation. Keep this confirmation until your official receipt arrives.</p>
        </div>
      </div>

      <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line text-sm sm:grid-cols-2">
        {[
          ["Reference", result.reference],
          ["Status", "Pending verification"],
          ["Cause", cause.name],
          ["Amount", `${money2(total)} in ${coin.ticker}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-white p-4">
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
            <dd className={cx("mt-1 font-semibold text-ink", k === "Reference" && "font-mono", k === "Status" && "text-warn")}>{v}</dd>
          </div>
        ))}
      </dl>

      <h3 className="mt-7 font-bold text-ink">What happens next</h3>
      <ol className="mt-3 space-y-2.5 text-[0.95rem] text-ink-2">
        {[
          "Our team checks your transaction on the blockchain — it reached our wallet for this coin, on the right network.",
          "Once it’s verified, we email your official receipt with our EIN — keep it for your tax records.",
          "Your gift is recorded against the cause you chose and sent to its partner organization within 24 hours of confirmation.",
        ].map((t, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white">{i + 1}</span>
            {t}
          </li>
        ))}
      </ol>

      {!result.hadEmail && state !== "saved" && (
        <form
          className="mt-7 rounded-2xl border border-line bg-paper p-4 print:hidden"
          onSubmit={async (e) => {
            e.preventDefault();
            setState("saving");
            const res = await addReceiptEmail({ reference: result.reference, email });
            if (res.ok) setState("saved");
            else {
              setState("error");
              setErr(res.error);
            }
          }}
        >
          <p className="text-sm font-semibold text-ink">Want your receipt? You didn’t give an email, so we can’t send it yet. Add one now:</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="dc-receipt-email" className="sr-only">
              Email for your receipt
            </label>
            <input
              id="dc-receipt-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              placeholder="you@example.com"
            />
            <button type="submit" className="btn btn-dark" disabled={state === "saving"}>
              {state === "saving" ? "Saving…" : "Send my receipt"}
            </button>
          </div>
          {state === "error" && <p className="mt-2 text-sm text-danger">{err}</p>}
        </form>
      )}
      {state === "saved" && (
        <p className="mt-7 rounded-xl bg-success-bg p-3.5 text-sm font-semibold text-success">
          Thanks — we’ll email your receipt once the donation is verified.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6 print:hidden">
        <Link href={`/track/?ref=${result.reference}`} className="btn btn-dark">
          Track this donation
        </Link>
        <button type="button" onClick={() => window.print()} className="btn btn-ghost">
          <Printer size={17} /> Print or save
        </button>
        <button type="button" onClick={onAnother} className="btn btn-ghost">
          Donate to another cause
        </button>
      </div>
    </div>
  );
}
