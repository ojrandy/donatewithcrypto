"use client";

// The live homepage donate card (P-21, T-022): markup and class names copied from #dcDonateCard on
// donatecrypto.co (old live site) (styles in src/styles/dc/home.css + dcx.css). The logic is ours (F-01): the
// submitDonation / addReceiptEmail server actions, shared TXID validation, ?cause= preselect,
// monthly-needs-email, honeypot. Differences from live are logged in doc 09 (D-12).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import QRCode from "qrcode";
import type { DonateData } from "@/lib/data";
import { normalizeTxid, txidProblem, explorerUrl } from "@/lib/txid";
import { partnerFundsLine } from "@/lib/home-copy";
import { addReceiptEmail, submitDonation } from "@/app/actions";
import { ProofUpload } from "./proof-upload";
import { CauseFund } from "./cause-fund";

type Coin = DonateData["coins"][number];
type Cause = DonateData["causes"][number];
type StepId = "dcStepBrowse" | "dcStepAmount" | "dcStepAddress" | "dcStepConfirm" | "dcStepSuccess";

/** Other parts of the homepage (top-causes carousel, reach map) talk to the card through these events. */
export const PICK_CAUSE_EVENT = "dc:pick-cause";
export const PICK_COUNTRY_EVENT = "dc:pick-country";

const money = (n: number) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const STABLE = new Set(["usdc", "usdt"]);
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CoinLogo({ coin, size }: { coin: Pick<Coin, "key" | "ticker">; size: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- live markup: a plain img filling its round holder
    <img
      src={`/coins/${coin.key}.png`}
      alt={coin.ticker}
      width={size}
      height={size}
      style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "50%" }}
    />
  );
}

function useCopy(): [string | null, (key: string, text: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (key: string, text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(key);
        setTimeout(() => setCopied((k) => (k === key ? null : k)), 1800);
      })
      .catch(() => {
        /* clipboard blocked: the value is still selectable */
      });
  };
  return [copied, copy];
}

export function DonateWidget({
  data,
  siteUrl,
  initialCause = null,
}: {
  data: DonateData;
  siteUrl: string;
  /** /donate/?cause=<slug> preselects a cause (the /donate/ page reads the param and passes it in). */
  initialCause?: string | null;
}) {
  const initial = initialCause;
  const bySlug = useMemo(() => new Map(data.causes.map((c) => [c.slug, c])), [data.causes]);
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, copy] = useCopy();

  /* ------------------------------------------------------------------ state */
  const [step, setStep] = useState<StepId>(initial && bySlug.has(initial) ? "dcStepAmount" : "dcStepBrowse");
  const [cause, setCause] = useState<Cause | null>(initial ? (bySlug.get(initial) ?? null) : null);
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [openCats, setOpenCats] = useState<Set<string>>(new Set());
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<"one_time" | "monthly">("one_time");
  const [freqEmail, setFreqEmail] = useState("");
  const [amplify, setAmplify] = useState(false);
  const [coin, setCoin] = useState<Coin | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [txid, setTxid] = useState("");
  const [txidError, setTxidError] = useState("");
  const [receiptEmail, setReceiptEmail] = useState("");
  const [message, setMessage] = useState("");
  const [hp, setHp] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [pending, startSubmit] = useTransition();
  const [result, setResult] = useState<{ reference: string; createdAt: string; txid: string; email: string } | null>(null);
  const [addEmail, setAddEmail] = useState("");
  const [addEmailState, setAddEmailState] = useState<{ status: "idle" | "saving" | "saved"; error: string }>({
    status: "idle",
    error: "",
  });

  // A new ?cause= during client navigation preselects it (adjust state during render, not in an effect).
  const [seenParam, setSeenParam] = useState(initial);
  if (initial !== seenParam) {
    setSeenParam(initial);
    if (initial && bySlug.has(initial)) {
      setCause(bySlug.get(initial)!);
      setStep("dcStepAmount");
    }
  }

  /* ------------------------------------------------------------------ navigation, as live showStep() */
  const firstRender = useRef(true);
  useEffect(() => {
    // Every step change scrolls the card into view and focuses the step (live behavior). A ?cause= deep link
    // on first load does the same, since live selects the cause on load.
    if (firstRender.current) {
      firstRender.current = false;
      if (step === "dcStepBrowse") return;
    }
    const card = cardRef.current;
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    const el = document.getElementById(step === "dcStepSuccess" ? "dcConfTitle" : step);
    el?.focus({ preventScroll: true });
  }, [step]);

  const selectCause = (c: Cause) => {
    setCause(c);
    setStep("dcStepAmount");
  };

  // Homepage carousel "Donate" buttons and reach-map clicks drive the card.
  useEffect(() => {
    const onCause = (e: Event) => {
      const c = bySlug.get((e as CustomEvent<string>).detail);
      if (!c) return;
      setCause(c);
      setStep("dcStepAmount");
    };
    const onCountry = (e: Event) => {
      setCountry((e as CustomEvent<string>).detail);
      setStep("dcStepBrowse");
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    // Links to #dcStepBrowse ("Donate now", the closing CTA) bring the card back to the browse step (live CTA handler).
    const onLink = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href$='#dcStepBrowse']");
      if (!a || new URL((a as HTMLAnchorElement).href).pathname !== window.location.pathname) return;
      e.preventDefault();
      setStep("dcStepBrowse");
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    document.addEventListener("click", onLink);
    window.addEventListener(PICK_CAUSE_EVENT, onCause);
    window.addEventListener(PICK_COUNTRY_EVENT, onCountry);
    return () => {
      document.removeEventListener("click", onLink);
      window.removeEventListener(PICK_CAUSE_EVENT, onCause);
      window.removeEventListener(PICK_COUNTRY_EVENT, onCountry);
    };
  }, [bySlug]);

  /* ------------------------------------------------------------------ browse step */
  const countries = useMemo(() => {
    const used = new Map(data.causes.map((c) => [c.country, c.countryName]));
    const list = [...used.entries()].filter(([s]) => s !== "global").sort((a, b) => a[1].localeCompare(b[1]));
    if (used.has("global")) list.push(["global", used.get("global")!]);
    return list;
  }, [data.causes]);

  const groups = useMemo(
    () =>
      data.categories
        .map((cat) => ({ cat, causes: data.causes.filter((c) => c.cat === cat.slug) }))
        .filter((g) => g.causes.length > 0),
    [data],
  );

  const needle = q.trim().toLowerCase();
  const filtering = needle !== "" || country !== "";
  const matches = (c: Cause) =>
    (country === "" || c.country === country) &&
    (needle === "" ||
      [c.name, c.desc, c.partner ?? "", c.partnerInfo?.track ?? "", c.countryName].join(" ").toLowerCase().includes(needle));
  const anyVisible = !filtering || groups.some((g) => g.causes.some(matches));

  // Clearing the filters closes every category again (live applyFilters()).
  const setFilter = (nextQ: string, nextCountry: string) => {
    setQ(nextQ);
    setCountry(nextCountry);
    if (!nextQ.trim() && !nextCountry) setOpenCats(new Set());
  };

  /* ------------------------------------------------------------------ amount step */
  const amt = parseFloat(amount);
  const amtOk = amt >= 1;
  const showAmtErr = amount !== "" && !amtOk;
  const emailOk = frequency === "one_time" || emailRe.test(freqEmail.trim());
  const ready = amtOk && !!coin && emailOk;
  const causeAmount = amtOk ? Math.round(amt * 100) / 100 : 0;
  const amplifyAmount = amplify ? +(causeAmount * 0.05).toFixed(2) : 0;
  const total = +(causeAmount + amplifyAmount).toFixed(2);

  const toAddress = () => {
    if (!ready || !coin) return;
    setQr(null);
    QRCode.toDataURL(coin.address, { margin: 4, scale: 6, color: { dark: "#000000", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
    setStep("dcStepAddress");
  };

  /* ------------------------------------------------------------------ confirm step */
  const submit = () => {
    if (!cause || !coin || pending) return;
    if (hp) return;
    const normalized = normalizeTxid(txid, coin.txFormat);
    const problem = txidProblem(normalized, coin);
    setTxidError(problem);
    if (problem) {
      document.getElementById("dcTxidInput")?.focus();
      return;
    }
    setTxid(normalized);
    setSubmitError("");
    const email = receiptEmail.trim();
    startSubmit(async () => {
      try {
        const res = await submitDonation({
          causeSlug: cause.slug,
          amountUsd: causeAmount,
          frequency,
          amplify,
          coinKey: coin.key,
          txid: normalized,
          email,
          message,
        });
        if (res.ok) {
          setResult({ reference: res.reference, createdAt: res.createdAt, txid: normalized, email });
          setAddEmailState({ status: "idle", error: "" });
          setStep("dcStepSuccess");
        } else if (res.field === "txid") {
          setTxidError(res.error);
        } else {
          setSubmitError(res.error);
        }
      } catch {
        setSubmitError("We couldn’t reach the server. Check your connection and try again — your transaction is safe on the blockchain.");
      }
    });
  };

  const donateAgain = () => {
    setAmount("");
    setTxid("");
    setReceiptEmail("");
    setMessage("");
    setTxidError("");
    setSubmitError("");
    setResult(null);
    setAddEmail("");
    setStep("dcStepBrowse");
  };

  /* ------------------------------------------------------------------ render helpers */
  const partnerBox = (c: Cause) => {
    const p = c.partnerInfo;
    const post = data.countryPosts[c.country];
    if (!p && !post) return null;
    const regs = p?.registrations ?? [];
    const facts = regs.filter((r) => /^(Founded|Headquarters)/.test(r));
    const line1 = [p?.country, ...regs.filter((r) => !facts.includes(r))].filter(Boolean).join(" · ");
    const meta = [line1, facts.join(" · ")].filter(Boolean);
    return (
      <div className="dc-flow-partner" id="dcChosenCausePartner">
        {p && (
          <>
            <span className="dc-flow-partner-label">Organization</span>
            <strong>{p.name}</strong>
            {meta.map((m) => (
              <span key={m}>
                <br />
                {m}
              </span>
            ))}
            <br />
            Verified by our team on {p.verified}
            {p.track && (
              <span className="dc-flow-partner-track">
                <b>Track record:</b> {p.track}
              </span>
            )}
            <span className="dc-flow-partner-funds">
              <b>How they receive funds:</b> {partnerFundsLine.split("{name}").join(p.name)}
            </span>
          </>
        )}
        {post && (
          <span className="dc-flow-country">
            <Link href={post.href}>Read our guide to giving in {c.countryName} &rarr;</Link>{" "}
            <span lang={post.lang} dir={post.dir}>
              {post.title}
            </span>
          </span>
        )}
      </div>
    );
  };

  const stepClass = (id: StepId) => `dc-flow${step === id ? " dc-active" : ""}`;
  const shareUrl = cause ? `${siteUrl}/cause/${cause.slug}/` : "";

  // "Amount to send": stablecoins are exact; for the rest we don't call a third-party price API (D-04),
  // so the box shows the USD value and tells the donor to convert in their wallet, like live's no-rate state.
  const amountValue = coin ? (STABLE.has(coin.key) ? `${total.toFixed(2)} ${coin.ticker}` : `${money(total)} in ${coin.ticker}`) : "";
  const amountNote = coin
    ? STABLE.has(coin.key)
      ? `1 ${coin.ticker} ≈ $1.00 — stablecoin, price doesn’t move`
      : `Send ${money(total)} worth of ${coin.ticker} using your wallet’s or exchange’s own price.`
    : "";

  const shortTx = (t: string) => (t.length > 22 ? `${t.slice(0, 10)}…${t.slice(-8)}` : t);

  return (
    <div className="dc-donate-card" id="dcDonateCard" data-nosnippet="" ref={cardRef}>
      {/* ------------------------------------------------------------------ 1. browse */}
      <div id="dcStepBrowse" tabIndex={-1} style={{ display: step === "dcStepBrowse" ? "block" : "none" }}>
        <h2>Ready to donate?</h2>
        <div className="dc-donate-sub">Select country, Search by name or browse by category, then select a cause to donate to</div>
        <div className="dc-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="#4A5170" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            id="dcCauseSearch"
            aria-label="Search causes"
            placeholder="Search causes, e.g. &quot;clean water&quot;"
            value={q}
            onChange={(e) => setFilter(e.target.value, country)}
          />
        </div>
        <select
          className="dc-country-select"
          id="dcCountrySelect"
          aria-label="Filter causes by country"
          value={country}
          onChange={(e) => setFilter(q, e.target.value)}
        >
          <option value="">Select Country</option>
          {countries.map(([slug, name]) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </select>
        <div className="dc-accordion" id="dcAccordion">
          {groups.map(({ cat, causes }) => {
            const catMatches = !filtering || causes.some(matches);
            const open = filtering ? catMatches : openCats.has(cat.slug);
            return (
              <div key={cat.slug} className={`dc-acc-item${open ? " dc-open" : ""}`} style={{ display: catMatches ? undefined : "none" }}>
                <button
                  type="button"
                  className="dc-acc-head"
                  aria-expanded={open}
                  onClick={() =>
                    setOpenCats((prev) => {
                      const next = new Set(prev);
                      if (open) next.delete(cat.slug);
                      else next.add(cat.slug);
                      return next;
                    })
                  }
                >
                  <span>
                    {cat.name}
                    <span className="dc-acc-count">({causes.length})</span>
                  </span>
                  <svg className="dc-acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A5170" strokeWidth="2" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <div className="dc-acc-body">
                  {causes.map((c) => {
                    const post = data.countryPosts[c.country];
                    return (
                      <div key={c.slug} className="dc-cause-row-wrap" style={{ display: !filtering || matches(c) ? undefined : "none" }}>
                        <button type="button" className="dc-cause-row" data-country={c.countryName} onClick={() => selectCause(c)}>
                          <span className="dc-cause-info">
                            <span className="dc-cause-name">{c.name}</span>
                            <span className="dc-cause-preview">{c.desc}</span>
                            {c.partner && <span className="dc-cause-partner">Organization: {c.partner}</span>}
                            {c.partnerInfo?.track && (
                              <span className="dc-cause-track">
                                <b>Track record:</b> {c.partnerInfo.track}
                              </span>
                            )}
                            <span className="dcx dcx-rowfund">
                              <CauseFund t={c.totals} goalYear={data.goalYear} />
                            </span>
                          </span>
                          <span className="dc-cause-loc">{c.countryName}</span>
                        </button>
                        {post && (
                          <Link className="dc-cause-country-link" href={post.href}>
                            About giving in {c.countryName} →
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <div className="dc-no-match" id="dcNoMatch" style={{ display: anyVisible ? "none" : "block" }}>
          No causes match your search. Try a different term.
        </div>
      </div>

      {/* ------------------------------------------------------------------ 2. amount + coin */}
      <div className={stepClass("dcStepAmount")} id="dcStepAmount" tabIndex={-1}>
        <button type="button" className="dc-flow-back" onClick={() => setStep("dcStepBrowse")}>
          ← Choose a different cause
        </button>
        <div className="dc-flow-cause">
          <strong id="dcChosenCauseName">{cause?.name}</strong>
          <span id="dcChosenCauseLoc">{cause?.countryName}</span>
          <p className="dc-flow-cause-desc" id="dcChosenCauseDesc">
            {cause?.desc}
          </p>
          {cause && (
            <div id="dcxChosen" className="dcx dcx-chosen">
              <CauseFund t={cause.totals} goalYear={data.goalYear} />
            </div>
          )}
          {cause && partnerBox(cause)}
          <div className="dc-cause-share">
            <span>Share this cause</span>
            <div className="dc-cause-share-row">
              <input
                type="text"
                id="dcChosenCauseShare"
                aria-label="Link to this cause"
                readOnly
                value={shareUrl}
                onClick={(e) => e.currentTarget.select()}
              />
              <button type="button" className="dc-cause-share-copy" id="dcCauseShareCopy" onClick={() => copy("share", shareUrl)}>
                {copied === "share" ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </div>
        <label className="dc-field-label" htmlFor="dcAmountInput">
          Donation amount (USD)
        </label>
        <input
          type="number"
          className={`dc-amount-input${showAmtErr ? " dc-input-invalid" : ""}`}
          id="dcAmountInput"
          placeholder="$50"
          min="1"
          step="0.01"
          inputMode="decimal"
          aria-describedby="dcAmountError dcBigGiftNote"
          aria-invalid={showAmtErr}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <div className={`dc-field-error${showAmtErr ? " dc-show" : ""}`} id="dcAmountError" role="alert">
          Please enter at least $1.00.
        </div>
        <div className={`dc-bigGift-note${amt > 5000 ? " dc-show" : ""}`} id="dcBigGiftNote">
          US donors: the IRS treats crypto as property. If your gift is worth more than $5,000 and you plan to claim a deduction,
          you&apos;ll generally need a qualified appraisal and IRS Form 8283 —{" "}
          <Link href="/contact/" style={{ color: "var(--dc-link)", fontWeight: 700 }}>
            contact us
          </Link>{" "}
          and we&apos;ll help with our part of it.
        </div>
        <div className="dc-frequency-toggle">
          {(["one_time", "monthly"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`dc-freq-btn${frequency === f ? " dc-freq-active" : ""}`}
              id={f === "one_time" ? "dcFreqOnce" : "dcFreqMonthly"}
              aria-pressed={frequency === f}
              onClick={() => setFrequency(f)}
            >
              {f === "one_time" ? "One-time" : "Monthly"}
            </button>
          ))}
        </div>
        <div className="dc-freq-note" id="dcFreqNote" style={{ display: frequency === "monthly" ? "block" : "none" }}>
          Crypto donations can&apos;t be auto-charged like a card. Choosing Monthly sets up an email reminder that brings you back to
          repeat this same donation each month — you&apos;ll always confirm and send it yourself.
        </div>
        <div id="dcFreqEmailWrap" style={{ display: frequency === "monthly" ? "block" : "none" }}>
          <label className="dc-field-label" htmlFor="dcFreqEmail">
            Email for monthly reminders
          </label>
          <input
            type="email"
            className="dc-amount-input"
            id="dcFreqEmail"
            placeholder="you@example.com"
            style={{ fontSize: 15 }}
            autoComplete="email"
            value={freqEmail}
            onChange={(e) => setFreqEmail(e.target.value)}
          />
        </div>
        <div className="dc-amplify-box">
          <label className="dc-amplify-label">
            <input type="checkbox" id="dcAmplifyCheck" checked={amplify} onChange={(e) => setAmplify(e.target.checked)} />
            <span>
              Add <strong>5%</strong> to the Amplify Fund
            </span>
          </label>
          <p className="dc-amplify-desc">
            A small extra amount, pooled from everyone who opts in, and distributed proportionally across every cause on this site at
            the end of each month — so causes with fewer direct donors still get a boost. This is real donor money, not a matched gift
            from us.
          </p>
          <div className="dc-amplify-total" id="dcAmplifyTotal" style={{ display: amplify && amt > 0 ? "block" : "none" }}>
            {amplify && amt > 0 && `$${amt.toFixed(2)} + $${(amt * 0.05).toFixed(2)} Amplify = $${(amt * 1.05).toFixed(2)} total`}
          </div>
        </div>
        <div className="dc-field-label" id="dcCryptoLabel">
          Choose a cryptocurrency
        </div>
        <div className="dc-crypto-grid" id="dcCryptoGrid" role="group" aria-labelledby="dcCryptoLabel">
          {data.coins.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`dc-crypto-btn${coin?.key === c.key ? " dc-selected" : ""}`}
              aria-pressed={coin?.key === c.key}
              aria-label={`${c.label} (${c.ticker}) on ${c.networkFull}`}
              onClick={() => setCoin(c)}
            >
              <span className="dc-crypto-btn-icon" data-coin={c.key} style={{ background: "#fff" }}>
                <CoinLogo coin={c} size={20} />
              </span>
              <span>
                {c.ticker}
                <span className="dc-crypto-net">{c.network}</span>
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="dc-continue-btn" id="dcToAddressBtn" disabled={!ready} onClick={toAddress}>
          Get wallet address
        </button>
      </div>

      {/* ------------------------------------------------------------------ 3. address */}
      <div className={stepClass("dcStepAddress")} id="dcStepAddress" tabIndex={-1}>
        <button type="button" className="dc-flow-back" onClick={() => setStep("dcStepAmount")}>
          ← Back
        </button>
        <div className="dc-flow-cause">
          <strong id="dcAddrCauseName">{cause?.name}</strong>
          <span id="dcAddrSummary">
            {coin &&
              `${money(total)} in ${coin.label} (${coin.ticker})${frequency === "monthly" ? " · Monthly" : ""}${
                amplify ? ` (incl. $${amplifyAmount.toFixed(2)} Amplify Fund)` : ""
              }`}
          </span>
        </div>
        <div className="dc-crypto-amount-box" id="dcCryptoAmountBox" style={coin ? { borderTopColor: coin.color } : undefined}>
          <div className="dc-crypto-amount-top">
            <span className="dc-crypto-amount-icon" id="dcCryptoAmountIcon" style={{ background: "#fff" }}>
              {coin && <CoinLogo coin={coin} size={16} />}
            </span>
            <span className="dc-crypto-amount-label">Amount to send</span>
          </div>
          <div className="dc-crypto-amount-value" id="dcCryptoAmountValue">
            {amountValue}
          </div>
          <div className="dc-crypto-amount-note" id="dcCryptoAmountNote">
            {amountNote}
          </div>
        </div>
        <div className="dc-address-box">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR is a data: URL drawn on the donor's device */}
          <img
            className="dc-qr-img"
            id="dcQrImg"
            alt="QR code of the donation wallet address shown below"
            src={qr ?? undefined}
            style={qr ? undefined : { display: "none" }}
          />
          <div className="dc-address-value" id="dcAddressValue">
            {coin?.address}
          </div>
          <button type="button" className="dc-copy-btn" id="dcCopyBtn" onClick={() => coin && copy("address", coin.address)}>
            {copied === "address" ? "Copied" : "Copy address"}
          </button>
        </div>
        <div className="dc-network-warn" id="dcNetworkWarn" role="note">
          {coin && (
            <>
              <strong>
                Send only {coin.ticker} on {coin.networkFull}.
              </strong>{" "}
              Sending a different coin, or this coin on another network, to this address can mean the donation is lost for good.
            </>
          )}
        </div>
        <div className="dc-hint">
          Send exactly this amount in <span id="dcCoinNameHint">{coin?.label}</span> to the address above, then confirm below.
        </div>
        <button
          type="button"
          className="dc-continue-btn"
          id="dcToConfirmBtn"
          style={{ marginTop: 18 }}
          onClick={() => {
            if (frequency === "monthly" && freqEmail.trim()) setReceiptEmail(freqEmail.trim());
            setStep("dcStepConfirm");
          }}
        >
          I&apos;ve sent it — confirm donation
        </button>
      </div>

      {/* ------------------------------------------------------------------ 4. confirm */}
      <div className={stepClass("dcStepConfirm")} id="dcStepConfirm" tabIndex={-1}>
        <button type="button" className="dc-flow-back" onClick={() => setStep("dcStepAddress")}>
          ← Back
        </button>
        <label className="dc-field-label" htmlFor="dcTxidInput">
          Transaction ID (TXID)
        </label>
        <input
          type="text"
          className={`dc-txid-input${txidError ? " dc-input-invalid" : ""}`}
          id="dcTxidInput"
          placeholder="Paste your transaction hash"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="dcTxidError"
          aria-invalid={!!txidError}
          value={txid}
          onChange={(e) => setTxid(e.target.value)}
        />
        <div className={`dc-field-error${txidError ? " dc-show" : ""}`} id="dcTxidError" role="alert">
          {txidError}
        </div>
        <div className="dc-hint">Find this in your wallet or exchange&apos;s transaction history right after sending.</div>
        <label className="dc-field-label" htmlFor="dcReceiptEmail">
          Email for your donation receipt {frequency === "monthly" ? "(required for monthly)" : "(optional)"}
        </label>
        <input
          type="email"
          className="dc-txid-input"
          id="dcReceiptEmail"
          placeholder="you@example.com"
          autoComplete="email"
          value={receiptEmail}
          onChange={(e) => setReceiptEmail(e.target.value)}
        />
        <div className="dc-hint">
          We&apos;ll email a confirmation now, and your official receipt once our team verifies the transaction on-chain. Leave blank to
          skip.
        </div>
        <label className="dc-field-label" htmlFor="dcDonorMessage">
          Leave a message (optional)
        </label>
        <textarea
          className="dc-txid-input"
          id="dcDonorMessage"
          rows={3}
          maxLength={1000}
          placeholder="Say something about why you're giving..."
          style={{ resize: "vertical", fontFamily: "inherit" }}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="dc-hint">This comes straight to our team — it isn&apos;t part of the blockchain transaction and isn&apos;t shared publicly.</div>
        <div className="dcf-hp" aria-hidden="true">
          <label htmlFor="dcWebsite">Leave this field empty</label>
          <input type="text" id="dcWebsite" name="website" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
        </div>
        <button type="button" className="dc-continue-btn" id="dcSubmitBtn" disabled={pending} onClick={submit}>
          {pending ? "Submitting..." : "Submit confirmation"}
        </button>
        <div className={`dc-field-error${submitError ? " dc-show" : ""}`} id="dcSubmitError" role="alert" style={{ marginTop: 10 }}>
          {submitError}
        </div>
      </div>

      {/* ------------------------------------------------------------------ 5. success */}
      <div className={stepClass("dcStepSuccess")} id="dcStepSuccess" tabIndex={-1}>
        {result && cause && coin && (
          <>
            <div className="dc-success">
              <svg viewBox="0 0 24 24" fill="none" stroke="#6B8F71" strokeWidth="2" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <h2 id="dcConfTitle" tabIndex={-1}>
                Thank you — your donation is submitted
              </h2>
              <p className="dc-conf-lede">We’ve recorded your donation. Keep this confirmation until your official receipt arrives.</p>
            </div>

            <div className="dc-conf-card" role="status" aria-live="polite">
              <div className="dc-conf-head">
                <span>
                  Reference <strong id="dcConfRef">{result.reference}</strong>
                </span>
                <span className="dc-conf-status">Pending verification</span>
              </div>
              <dl className="dc-conf-list">
                <div>
                  <dt>Cause</dt>
                  <dd id="dcConfCause">
                    {cause.name} ({cause.countryName})
                  </dd>
                </div>
                {cause.partnerInfo && (
                  <div id="dcConfPartnerRow">
                    <dt>Funds handled by</dt>
                    <dd id="dcConfPartner">
                      {cause.partnerInfo.name}
                      {cause.partnerInfo.country ? ` (${cause.partnerInfo.country})` : ""}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Amount</dt>
                  <dd id="dcConfAmount">
                    {money(total)}
                    {amplifyAmount > 0 ? ` (incl. ${money(amplifyAmount)} Amplify Fund)` : ""}
                  </dd>
                </div>
                <div>
                  <dt>Sent as</dt>
                  <dd id="dcConfCoin">
                    {STABLE.has(coin.key) ? amountValue : coin.ticker} on {coin.networkFull}
                  </dd>
                </div>
                <div id="dcConfTxRow">
                  <dt>Transaction ID</dt>
                  <dd>
                    <code id="dcConfTx" title={result.txid}>
                      {shortTx(result.txid)}
                    </code>{" "}
                    <button type="button" className="dc-conf-copy" id="dcConfTxCopy" onClick={() => copy("tx", result.txid)}>
                      {copied === "tx" ? "Copied" : "Copy"}
                    </button>
                  </dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd id="dcConfDate">{new Date(result.createdAt).toLocaleDateString()}</dd>
                </div>
                {frequency === "monthly" && (
                  <div id="dcConfMonthlyRow">
                    <dt>Monthly</dt>
                    <dd id="dcConfMonthly">We’ll email your next reminder around this time next month.</dd>
                  </div>
                )}
              </dl>
              <a
                href={explorerUrl(coin.explorer, result.txid)}
                id="dcExplorerLink"
                target="_blank"
                rel="noopener"
                className="dc-explorer-link"
                style={{ display: "inline-block" }}
              >
                View your transaction on the block explorer →
              </a>
            </div>

            <div className="dc-conf-next">
              <h3>What happens next</h3>
              <ol>
                <li>Our team checks your transaction on the blockchain — it reached our wallet for this coin, on the right network.</li>
                <li id="dcConfNextReceipt">
                  {result.email || addEmailState.status === "saved"
                    ? "Once it’s verified, we email your official receipt with our EIN — keep it for your tax records."
                    : "Once it’s verified, your official receipt is ready — add an email below so we can send it to you."}
                </li>
                <li>
                  Your gift is recorded against the cause you chose and sent to its partner organization within 24 hours of confirmation.
                </li>
              </ol>
            </div>

            <p className="dc-conf-note" id="dcConfEmailNote">
              {result.email
                ? `We’ve emailed a confirmation to ${result.email}. Your official receipt will follow at the same address once the transaction is verified.`
                : addEmailState.status === "saved"
                  ? `Thanks — we’ll email your receipt to ${addEmail.trim()}. Your official receipt will follow once the transaction is verified.`
                  : ""}
            </p>

            {!result.email && addEmailState.status !== "saved" && (
              <div className="dc-conf-box" id="dcConfAddEmail" style={{ display: "block" }}>
                <p>
                  <strong>Want your receipt?</strong> You didn’t give an email, so we can’t send it yet. Add one now:
                </p>
                <div className="dc-conf-row">
                  <label className="dc-sr-only" htmlFor="dcConfEmailInput">
                    Email for your receipt
                  </label>
                  <input
                    type="email"
                    id="dcConfEmailInput"
                    className="dc-txid-input"
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                  />
                  <button
                    type="button"
                    className="dc-conf-btn"
                    id="dcConfEmailBtn"
                    disabled={addEmailState.status === "saving"}
                    onClick={async () => {
                      const email = addEmail.trim();
                      if (!emailRe.test(email)) {
                        setAddEmailState({ status: "idle", error: "Please enter a valid email address." });
                        return;
                      }
                      setAddEmailState({ status: "saving", error: "" });
                      try {
                        const res = await addReceiptEmail({ reference: result.reference, email });
                        setAddEmailState(res.ok ? { status: "saved", error: "" } : { status: "idle", error: res.error });
                      } catch {
                        setAddEmailState({ status: "idle", error: "Couldn’t reach the server — please try again." });
                      }
                    }}
                  >
                    Send my receipt
                  </button>
                </div>
                <div className={`dc-field-error${addEmailState.error ? " dc-show" : ""}`} id="dcConfEmailError" role="alert">
                  {addEmailState.error}
                </div>
              </div>
            )}

            {/* Not on the live site: donors can send a screenshot of the transfer for staff to check (D-27). */}
            <ProofUpload
              reference={result.reference}
              boxClass="dc-conf-box"
              buttonClass="dc-conf-btn"
              inputClass="dc-txid-input"
              errorClass="dc-field-error"
              errorShownClass="dc-show"
            />

            {/* Live offers a donor account here; accounts are phase 2 (D-03), so the same box links to /track/. */}
            <div className="dc-conf-box" id="dcConfGuest" style={{ display: "block" }}>
              <p>
                <strong>Track this donation.</strong>{" "}
                <span id="dcConfGuestText">
                  Look it up any time with reference {result.reference} or your transaction ID — no account needed. Its status switches
                  from <em>Pending</em> to <em>Confirmed</em> once we verify it.
                </span>
              </p>
              <Link className="dc-conf-btn" href={`/track/?ref=${result.reference}`}>
                Track this donation →
              </Link>
            </div>

            <div className="dc-conf-actions">
              <button type="button" className="dc-conf-link" id="dcConfPrint" onClick={() => window.print()}>
                Print or save this confirmation
              </button>
              <button type="button" className="dc-conf-link" id="dcConfAgain" onClick={donateAgain}>
                Donate to another cause
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
