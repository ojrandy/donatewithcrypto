import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin } from "lucide-react";
import { cx, money, num, pct } from "@/lib/format";
import type { CauseSummary, Category, Country } from "@/lib/data";

/* ------------------------------------------------------------------ JSON-LD */
export function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with </ escaped so it can't close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/* ------------------------------------------------------------------ hero */
export function PageHero({
  eyebrow,
  title,
  lede,
  updated,
  children,
  crumbs,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  updated?: string;
  children?: React.ReactNode;
  crumbs?: { href: string; label: string }[];
}) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-cream/60">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber/15 blur-3xl" />
      <div className="container-x relative py-12 sm:py-16">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="display max-w-4xl text-balance text-[2.2rem] text-ink sm:text-5xl">{title}</h1>
        {lede && <p className="mt-5 max-w-3xl text-pretty text-lg leading-relaxed text-ink-2">{lede}</p>}
        {updated && <p className="mt-4 text-sm text-muted">Last updated: {updated}</p>}
        {children}
      </div>
    </section>
  );
}

export function Breadcrumbs({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-ink">
            Home
          </Link>
        </li>
        {items.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1.5">
            <span aria-hidden>/</span>
            {i === items.length - 1 ? (
              <span aria-current="page" className="text-ink-2">
                {c.label}
              </span>
            ) : (
              <Link href={c.href} className="hover:text-ink">
                {c.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ------------------------------------------------------------------ section heading */
export function SectionHeading({
  eyebrow,
  title,
  lede,
  align = "left",
  light = false,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  align?: "left" | "center";
  light?: boolean;
}) {
  return (
    <div className={cx("max-w-3xl", align === "center" && "mx-auto text-center")}>
      {eyebrow && <p className={cx("eyebrow mb-3", light && "text-amber-2")}>{eyebrow}</p>}
      <h2 className={cx("display text-balance text-3xl sm:text-[2.6rem]", light ? "text-white" : "text-ink")}>{title}</h2>
      {lede && (
        <p className={cx("mt-4 text-pretty text-lg leading-relaxed", light ? "text-white/75" : "text-ink-2")}>{lede}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ icons */
export function CategoryIcon({ svg, className }: { svg: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      // Icon paths come from our own seeded category data.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/* ------------------------------------------------------------------ progress */
export function GoalBar({ raised, goal, className }: { raised: number; goal: number; className?: string }) {
  const p = pct(raised, goal);
  return (
    <div className={className}>
      <div
        className="h-2 overflow-hidden rounded-full bg-sand"
        role="img"
        aria-label={`${money(raised)} of the ${money(goal)} goal for this year`}
      >
        <div className="h-full rounded-full bg-gradient-to-r from-amber-deep to-amber" style={{ width: `${Math.max(p, 2)}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ cause card */
export function CauseCard({
  cause,
  category,
  country,
}: {
  cause: CauseSummary;
  category?: Pick<Category, "name" | "icon">;
  country?: Pick<Country, "name">;
}) {
  return (
    <article className="group card relative flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted">
        {category && (
          <span className="inline-flex items-center gap-1.5 text-amber-deep">
            <CategoryIcon svg={category.icon} className="h-4 w-4" />
            {category.name}
          </span>
        )}
        {country && (
          <span className="inline-flex items-center gap-1">
            <MapPin size={13} />
            {country.name}
          </span>
        )}
      </div>
      <h3 className="mt-3 text-lg font-bold leading-snug text-ink">
        <Link href={`/cause/${cause.slug}/`} className="after:absolute after:inset-0">
          {cause.name}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 text-[0.94rem] leading-relaxed text-ink-2">{cause.shortDesc}</p>
      {cause.partnerName && (
        <p className="mt-3 inline-flex items-start gap-1.5 text-sm text-muted">
          <BadgeCheck size={16} className="mt-0.5 shrink-0 text-success" />
          <span>{cause.partnerName}</span>
        </p>
      )}
      <div className="mt-auto pt-5">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-bold text-ink tabular">{money(cause.totalRaised)} raised</span>
          <span className="text-muted tabular">{num(cause.donors)} donors</span>
        </div>
        <GoalBar raised={cause.yearRaised} goal={cause.yearGoal} />
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ misc */
export function ArrowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cx("link inline-flex items-center gap-1.5", className)}>
      {children}
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}

/** Renders sanitized editorial HTML produced by scripts/import-content.mjs. */
export function ContentHtml({ html, className }: { html: string; className?: string }) {
  return <div className={cx("content", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
