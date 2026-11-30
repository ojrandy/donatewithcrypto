// Live "fund" block (dcx-total / dcx-track / dcx-yr): total raised since verification, donors,
// this year's progress bar and this year's raised vs goal. Same markup in the donate-list rows,
// the chosen-cause box and the "Causes donors are backing this year" cards.

export type CauseTotals = { raised: number; donors: number; since: string; year: number; goal: number };

const usd = (v: number) => "$" + Math.round(v).toLocaleString("en-US");
const int = (v: number) => Math.round(v).toLocaleString("en-US");

/** Progress bar width, as live: this year's share of the goal, one decimal, 2% floor so it stays visible. */
export function goalPct(t: CauseTotals) {
  if (!t.goal) return 2;
  return Math.max(2, Math.min(100, Math.round((t.year / t.goal) * 1000) / 10));
}

export function CauseFund({ t, goalYear }: { t: CauseTotals; goalYear: number }) {
  return (
    <>
      <span className="dcx-total">
        <span>
          <b className="dcx-big">{usd(t.raised)}</b> raised{t.since ? ` since ${t.since}` : ""}
        </span>
        <span className="dcx-d">
          <b>{int(t.donors)}</b> donors
        </span>
      </span>
      <span className="dcx-track">
        <i style={{ width: `${goalPct(t)}%` }} />
      </span>
      {t.goal > 0 && (
        <span className="dcx-yr">
          <span>
            Raised in {goalYear}: <b>{usd(t.year)}</b>
          </span>
          <span>
            Goal for {goalYear}: <b>{usd(t.goal)}</b>
          </span>
        </span>
      )}
    </>
  );
}
