// Homepage (P-20, T-020/T-021): the live page's .dc-root markup, section by section, in live order.
// Styles: src/styles/dc/home.css, dcx.css, dccc.css (ported verbatim, D-09). Copy the live page
// hard-codes lives in src/lib/home-copy.ts; numbers come from getSiteStats()/getDonateData() (D-05).
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";
import { getDonateData, getSiteStats } from "@/lib/data";
import { getHomeCountryCards, getHomeTopCauses, getRelatedOrgs } from "@/lib/content";
import { homeFaq, howItWorks, vettingChecks, whyCrypto } from "@/lib/home-copy";
import { moneyShort } from "@/lib/format";
import { site } from "@/lib/site";
import { DonateWidget } from "@/components/donate/donate-widget";
import { CountUp } from "@/components/home/count-up";
import { CountryCarousel } from "@/components/home/country-carousel";
import { HomeFaq } from "@/components/home/home-faq";
import { ReachMap } from "@/components/home/reach-map";
import { TopCauses, type TopCauseCard } from "@/components/home/top-causes";
import { JsonLd } from "@/components/ui";

export async function generateMetadata(): Promise<Metadata> {
  return liveMetadata("/", {
    title: { absolute: "Donate Crypto to Charity: Bitcoin, ETH & USDT - DonatewithCrypto" },
    alternates: { canonical: "/" },
  });
}

/** The six floating coin bubbles over the banner (live .dc-float-1…6). */
const floatCoins = ["btc", "eth", "sol", "bnb", "usdc", "doge"];

function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#6B8F71" strokeWidth="2" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function Steps({ items }: { items: { title: string; text: string }[] }) {
  return (
    <div className="dc-steps dc-reveal-stagger">
      {items.map((s, i) => (
        <div className="dc-step" key={s.title}>
          <div className="dc-step-num">{i + 1}</div>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
        </div>
      ))}
    </div>
  );
}

export default async function HomePage() {
  const [stats, donate, pool, countryCards, orgs] = await Promise.all([
    getSiteStats(),
    getDonateData(),
    getHomeTopCauses(),
    getHomeCountryCards(),
    getRelatedOrgs(),
  ]);

  const causeBySlug = new Map(donate.causes.map((c) => [c.slug, c]));
  const catName = new Map(donate.categories.map((c) => [c.slug, c.name]));
  const countByCat = new Map<string, number>();
  for (const c of donate.causes) countByCat.set(c.cat, (countByCat.get(c.cat) ?? 0) + 1);

  const topCards: TopCauseCard[] = pool.flatMap((p) => {
    const c = causeBySlug.get(p.slug);
    if (!c) return [];
    return [
      {
        slug: c.slug,
        lead: p.lead,
        image: p.image,
        name: c.name,
        country: c.countryName,
        category: catName.get(c.cat) ?? "",
        desc: c.desc,
        org: c.partner,
        verified: c.partnerInfo?.verifiedShort ?? "",
        totals: c.totals,
      },
    ];
  });

  const placeMap = new Map<string, { slug: string; name: string; causes: string[] }>();
  for (const c of donate.causes) {
    const p = placeMap.get(c.country) ?? { slug: c.country, name: c.countryName, causes: [] };
    p.causes.push(c.name);
    placeMap.set(c.country, p);
  }
  const reachCoins = donate.coins.map((c) => ({ key: c.key, ticker: c.ticker, color: c.color }));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${site.url}/#website`,
          url: `${site.url}/`,
          name: site.name,
          description: site.tagline,
          publisher: { "@id": `${site.url}/#organization` },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: homeFaq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />

      {/* Live wraps the page markup in Astra's .entry-content and Elementor's .elementor; their element rules apply (D-09). */}
      <div className="entry-content">
        <div className="elementor">
          <div className="dc-root">
            {/* 1 · banner + floating coins */}
            <div className="dc-hero-banner-wrap">
              <Image
                src="/brand/donatewithcrypto-hero.png"
                alt="DonatewithCrypto — Where crypto meets compassion. Donate cryptocurrency directly to vetted causes worldwide."
                width={2650}
                height={2170}
                className="dc-hero-banner"
                sizes="100vw"
                priority
              />
              <div className="dc-hero-coins" aria-hidden="true">
                {floatCoins.map((key, i) => (
                  <span key={key} className={`dc-float-coin dc-float-${i + 1}`} data-coin={key} style={{ background: "#fff" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- live: logo img filling the bubble */}
                    <img
                      src={`/coins/${key}.png`}
                      alt=""
                      width={20}
                      height={20}
                      style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "50%" }}
                    />
                  </span>
                ))}
              </div>
            </div>

            {/* Live: "Have a DonatewithCrypto account?" bar. Accounts are phase 2 (D-03), so per Q-01 it points to /track/. */}
            <div className="dc-welcome-bar dc-loggedout-bar" id="dcLoggedOutBar">
              <div className="dc-wrap dc-welcome-bar-inner">
                <div className="dc-welcome-user">
                  <div className="dc-welcome-text-wrap">
                    <div className="dc-welcome-text">Already donated through us?</div>
                    <div className="dc-welcome-subtext">
                      Track any donation by its reference or transaction ID.
                    </div>
                  </div>
                </div>
                <div className="dc-welcome-actions">
                  <Link href="/track/" className="dc-welcome-logout-btn">
                    Track
                  </Link>
                  <Link href="#dcStepBrowse" className="dc-welcome-dashboard-btn">
                    Donate
                  </Link>
                </div>
              </div>
            </div>

            {/* 2 · hero text + stats + donate card */}
            <section className="dc-wrap dc-hero">
              <div className="dc-hero-content">
                <div className="dc-hero-eyebrow">Give crypto directly to causes worldwide</div>
                <h1>Your crypto can reach the cause you actually care about.</h1>
                <p className="dc-lede">
                  Search hundreds of vetted causes across education, health, disaster relief and more — pick one, send crypto to
                  our verified wallet, and confirm with your transaction ID. No platform fee, and every gift is recorded against
                  the cause you chose.
                </p>
                <div className="dc-hero-stats">
                  <div>
                    <div className="dc-stat-num">{moneyShort(stats.totalDonated)}</div>
                    <div className="dc-stat-label">Donated through DonatewithCrypto since {stats.sinceYear}</div>
                  </div>
                  <div>
                    <div className="dc-stat-num" id="dcStatCauses">
                      <CountUp to={stats.causes} />
                    </div>
                    <div className="dc-stat-label">Causes listed</div>
                  </div>
                  <div>
                    <div className="dc-stat-num" id="dcStatCountries">
                      <CountUp to={stats.countries} />
                    </div>
                    <div className="dc-stat-label">Countries reached</div>
                  </div>
                  <div>
                    <div className="dc-stat-num">100%</div>
                    <div className="dc-stat-label">Causes reviewed before listing</div>
                  </div>
                </div>
                <Link href="/impact/" className="dc-trust-link" style={{ marginTop: 14 }}>
                  See the full impact &amp; annual report →
                </Link>
                <div className="dc-program-of">
                  <span>A program of Global Relief Group</span>
                  <Image
                    src="/media/2026-09-file_00000000a3ec820c90c13f15921d22e6.png"
                    alt="Global Relief Group"
                    width={1254}
                    height={1254}
                    sizes="96px"
                  />
                </div>
              </div>
              <DonateWidget data={donate} siteUrl={site.url} />
            </section>

            {/* 3 · causes donors are backing this year */}
            <TopCauses cards={topCards} goalYear={donate.goalYear} />

            {/* 4 · global reach */}
            <section className="dc-reach" id="global-reach" aria-labelledby="dcReachTitle">
              <div className="dc-wrap">
                <div className="dc-reach-head">
                  <div>
                    <div className="dc-reach-eyebrow">Global reach</div>
                    <h2 id="dcReachTitle">Crypto from anywhere. Causes everywhere.</h2>
                    <p className="dc-reach-sub">
                      Every glowing point is a country with causes on DonatewithCrypto — bigger points have more. Tap one to see its
                      causes.
                    </p>
                  </div>
                  <ul className="dc-reach-stats" aria-label="At a glance">
                    <li>
                      <strong id="dcReachCauses">{stats.causes}</strong>
                      <span>causes</span>
                    </li>
                    <li>
                      <strong id="dcReachCountries">{stats.countries}</strong>
                      <span>countries</span>
                    </li>
                    <li>
                      <strong id="dcReachCoins">{stats.coins}</strong>
                      <span>cryptocurrencies</span>
                    </li>
                  </ul>
                </div>
                <ReachMap places={[...placeMap.values()]} coins={reachCoins} />
                <div className="dc-reach-foot">
                  <div className="dc-reach-ticker" id="dcReachTicker" aria-hidden="true">
                    <span className="dc-reach-live" />
                    <span id="dcReachTickerText">Gifts arrive from donors in every region</span>
                  </div>
                  <div className="dc-reach-legend" aria-hidden="true">
                    <span>
                      <i className="dc-lg-hub" />
                      Donor regions
                    </span>
                    <span>
                      <i className="dc-lg-place" />
                      Countries with causes
                    </span>
                    <span className="dc-reach-note">Illustration — not live transactions</span>
                  </div>
                </div>
                <p className="dc-reach-sr">
                  You can also choose a country from the “Select Country” filter in the donation form above.
                </p>
              </div>
            </section>

            {/* 5 · how we vet */}
            <section className="dc-section dc-section-alt">
              <div className="dc-wrap">
                <div className="dc-section-head dc-reveal">
                  <h2>How we make sure your gift reaches somewhere real</h2>
                  <p>
                    &quot;100% of causes reviewed&quot; is a number you&apos;ll see on this page — here&apos;s what actually sits
                    behind it: the checks a cause has to pass before it&apos;s ever listed, and what happens to your money once
                    it&apos;s confirmed.
                  </p>
                </div>
                <Steps items={vettingChecks} />
                <div className="dc-trust-panel dc-reveal" style={{ marginTop: 44 }}>
                  <h3>Where your donation actually goes</h3>
                  <p>
                    When you send crypto here, it goes directly into our verified wallet for that currency — no card network, no
                    payment processor, and no platform fee taken from any gift. Causes that share a currency share that address;
                    it&apos;s your donation record, not a separate wallet, that ties your gift to the specific cause you picked.
                  </p>
                  <p>
                    Within 24 hours of our team confirming your donation on the blockchain, we convert it and send it by bank
                    transfer to the registered bank account of the cause’s partner organization. The cause’s total on its page
                    goes up as soon as your gift is confirmed, and our <Link href="/impact/">Impact &amp; Annual Report</Link>{" "}
                    shows every country and cause.
                  </p>
                  <p>
                    If you add the optional <strong>Amplify Fund</strong> (5% on top), that portion is pooled with every other
                    donor who opted in and distributed proportionally across all causes at the end of each month — real money from
                    real donors, not a matching gift funded by us. It&apos;s the one mechanism here that spreads support to causes
                    that get fewer direct donations.
                  </p>
                </div>
                <div className="dc-trust-limits dc-reveal">
                  <h3>What this review does not do</h3>
                  <p>
                    We don&apos;t audit each organization&apos;s internal financials the way a large platform with dedicated
                    compliance staff might, and we don&apos;t independently verify on-the-ground program outcomes after a donation
                    is sent. On-chain traceability means anyone can confirm a donation reached the address we published — it
                    doesn&apos;t, by itself, verify how a recipient organization used those funds afterward. We&apos;d rather say
                    that plainly than imply a guarantee we can&apos;t back up.
                  </p>
                </div>
                <div className="dc-trust-links" style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                  <Link className="dc-trust-link" href="/how-we-vet-causes/">
                    Read the full breakdown of how we vet causes →
                  </Link>
                  <Link className="dc-trust-link" href="/about/">
                    Learn who we are →
                  </Link>
                  <Link className="dc-trust-link" href="/for-nonprofits/">
                    Run a nonprofit? Apply to be listed →
                  </Link>
                </div>
              </div>
            </section>

            {/* 6 · trust bar */}
            <section className="dc-trustbar">
              <div className="dc-wrap dc-reveal-stagger">
                <div className="dc-trust-item">
                  <div className="dc-stat-num" id="dcTrustCauses">
                    <CountUp to={stats.causes} />
                  </div>
                  <div className="dc-stat-label">Active causes across {stats.categories} categories</div>
                </div>
                <div className="dc-trust-item">
                  <div className="dc-stat-num">
                    <CountUp to={stats.coins} />
                  </div>
                  <div className="dc-stat-label">Cryptocurrencies accepted</div>
                </div>
                <div className="dc-trust-item">
                  <div className="dc-stat-num">{stats.feePercent}%</div>
                  <div className="dc-stat-label">Platform fee — every cause gets the full gift</div>
                </div>
                <div className="dc-trust-item">
                  <div className="dc-stat-num">On-chain</div>
                  <div className="dc-stat-label">Every confirmed donation is publicly traceable</div>
                </div>
              </div>
            </section>

            {/* 7 · photo split: hands */}
            <section className="dc-section">
              <div className="dc-wrap dc-photo-split dc-reveal">
                <div className="dc-photo-bleed">
                  <div className="dc-photo-frame">
                    <Image
                      src="/brand/hands.jpg"
                      alt="A diverse circle of donors and volunteers joining hands, representing donors connected directly to causes worldwide"
                      width={1000}
                      height={750}
                      sizes="(max-width: 880px) 100vw, 560px"
                    />
                    <div className="dc-photo-band">
                      <p className="dc-photo-band-eyebrow">Direct &amp; borderless</p>
                      <p className="dc-photo-band-title">No middleman between you and the cause.</p>
                    </div>
                  </div>
                  <div className="dc-photo-caption">
                    <div className="dc-stat-num">On-chain</div>
                    <div className="dc-stat-label">Visible on a public blockchain the moment it&apos;s sent</div>
                  </div>
                </div>
                <div>
                  <h2 style={{ fontSize: "clamp(24px,3vw,32px)", fontWeight: 600 }}>
                    Every gift moves straight onto the blockchain — no card network in between.
                  </h2>
                  <p style={{ color: "var(--dc-ink-soft)", fontSize: 16.5, marginTop: 14, maxWidth: "46ch" }}>
                    There&apos;s no Visa, Stripe, or PayPal sitting between you and us — you send crypto directly, the same
                    direct, borderless connection this photo shows, just running on a blockchain instead of a handshake. We
                    receive it on behalf of the cause you picked, into our verified wallet for that currency; causes sharing a
                    currency share that address, and it&apos;s your donation record — not a separate wallet — that ties your gift
                    to the specific cause.
                  </p>
                  <ul className="dc-feature-list" style={{ marginTop: 20 }}>
                    <li>
                      <Check />
                      <div>
                        <strong>No borders to cross.</strong> The same address works whether you&apos;re sending from London,
                        Lagos, or Lima.
                      </div>
                    </li>
                    <li>
                      <Check />
                      <div>
                        <strong>Publicly verifiable.</strong> Every donation we receive is visible on a public block explorer the
                        moment it&apos;s confirmed — you don&apos;t have to take our word for it.
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 8 · how it works */}
            <section className="dc-section" id="how-it-works">
              <div className="dc-wrap">
                <div className="dc-section-head dc-reveal">
                  <h2>How giving crypto here actually works</h2>
                  <p>No account required, no platform fee, and no card network or payment processor in between.</p>
                </div>
                <Steps items={howItWorks} />
              </div>
            </section>

            {/* 9 · categories */}
            <section className="dc-section dc-section-alt">
              <div className="dc-wrap">
                <div className="dc-section-head dc-reveal">
                  <h2>Every cause is organized so you can find it fast</h2>
                  <p>Nineteen categories cover the causes currently listed — search finds a specific organization in seconds.</p>
                </div>
                <div className="dc-cat-grid dc-reveal-stagger" id="dcCatGrid">
                  {donate.categories
                    .filter((c) => countByCat.get(c.slug))
                    .map((c) => (
                      <div className="dc-cat-card" key={c.slug}>
                        <div className="dc-cat-icon" style={{ background: "#F1EADA", color: "#C97F1F" }}>
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#C97F1F"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: c.icon }}
                          />
                        </div>
                        <h3>{c.name}</h3>
                        <p>
                          {c.shortDesc} — {countByCat.get(c.slug)} listed
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            </section>

            {/* 10 · photo split: community */}
            <section className="dc-section">
              <div className="dc-wrap dc-photo-split dc-reveal">
                <div>
                  <h2 style={{ fontSize: "clamp(24px,3vw,32px)", fontWeight: 600 }}>
                    Behind every category is a community like this one.
                  </h2>
                  <p style={{ color: "var(--dc-ink-soft)", fontSize: 16.5, marginTop: 14, maxWidth: "46ch" }}>
                    Search &quot;clean water&quot; or browse Children &amp; Youth, and what you&apos;re actually funding is
                    ordinary kids getting to just be kids — school lunches, safe housing, a well close enough to walk to. Nineteen
                    categories, real families on the other end of each one.
                  </p>
                  <div className="dc-hero-stats" style={{ marginTop: 28 }}>
                    <div>
                      <div className="dc-stat-num">{stats.categories}</div>
                      <div className="dc-stat-label">Cause categories</div>
                    </div>
                    <div>
                      <div className="dc-stat-num">{stats.feePercent}%</div>
                      <div className="dc-stat-label">Platform fee on your gift</div>
                    </div>
                  </div>
                </div>
                <div className="dc-photo-frame dc-photo-bleed">
                  <Image
                    src="/brand/kids-community.jpg"
                    alt="A group of diverse children laughing together outdoors, representing the communities behind DonatewithCrypto's causes"
                    width={1000}
                    height={750}
                    sizes="(max-width: 880px) 100vw, 560px"
                  />
                  <div className="dc-photo-band">
                    <p className="dc-photo-band-eyebrow">Real families</p>
                    <p className="dc-photo-band-title">This is who your gift actually reaches.</p>
                    <p className="dc-photo-band-sub">
                      {stats.categories} cause categories — every one of them a community like this.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 11 · why crypto */}
            <section className="dc-section" id="why-crypto">
              <div className="dc-wrap dc-feature-row dc-reveal">
                <div>
                  <h2 style={{ fontSize: "clamp(24px,3vw,32px)", fontWeight: 600 }}>Why donors are choosing to give in crypto</h2>
                  <ul className="dc-feature-list">
                    {whyCrypto.map((w) => (
                      <li key={w.title}>
                        <Check />
                        <div>
                          <strong>{w.title}</strong> {w.text}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="dc-panel">
                  <svg
                    className="dc-panel-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#E8A33D"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 21v-8" />
                    <path d="M12 13c-4.5 0-6.5-3-6.5-6.5 3.5 0 6 1.8 6.5 4.5.5-2.7 3-4.5 6.5-4.5C18.5 10 16.5 13 12 13Z" />
                    <path d="M9 21h6" />
                  </svg>
                  <h3>Traceable by design</h3>
                  <p>
                    Because donations move as real on-chain transactions rather than through a card or payment processor, anyone
                    can verify a confirmed gift independently — you&apos;re not asked to simply trust a dashboard.
                  </p>
                  <div className="dc-panel-tx">0x7a9f...c31e → confirmed → Community Well Project, Mali</div>
                </div>
              </div>
            </section>

            {/* 12 · FAQ */}
            <section className="dc-section dc-section-alt" id="faq">
              <div className="dc-wrap" style={{ maxWidth: 760 }}>
                <div className="dc-section-head dc-reveal" style={{ marginBottom: 28 }}>
                  <h2>Common questions</h2>
                </div>
                <HomeFaq items={homeFaq} />
                <div style={{ display: "flex", gap: 24, flexWrap: "wrap", marginTop: 12 }}>
                  <Link className="dc-trust-link" href="/faq/">
                    See the full FAQ (28 questions) →
                  </Link>
                  <Link className="dc-trust-link" href="/contact/">
                    Still have a question? Contact us →
                  </Link>
                </div>
              </div>
            </section>

            {/* 13 · related organizations */}
            <section className="dc-section dc-section-alt" id="related-organizations">
              <div className="dc-wrap">
                <div className="dc-section-head dc-reveal">
                  <h2>Organizations doing related work worldwide</h2>
                  <p>
                    Beyond the causes listed above, these established organizations work globally across health, crisis response,
                    and humanitarian aid — a resource if you want to explore other ways to help. These organizations are
                    independent of DonatewithCrypto and are listed for information only.
                  </p>
                </div>
                <div className="dc-org-grid dc-reveal-stagger" id="dcOrgGrid">
                  {orgs.map((o) => (
                    <div className="dc-org-card" key={o.name}>
                      <h3>{o.name}</h3>
                      <p>{o.role}</p>
                      <p className="dc-org-achievement">{o.achievement}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 14 · for nonprofits */}
            <section className="dc-section">
              <div className="dc-close dc-reveal">
                <h2>Run a nonprofit or verified cause? Get listed on DonatewithCrypto.</h2>
                <p style={{ color: "#fff", opacity: 0.9, maxWidth: "52ch", margin: "12px auto 0", fontSize: 15 }}>
                  No 501(c)(3)-only restriction — causes worldwide are welcome. 0% platform fee, no crypto experience needed on
                  your end.
                </p>
                <Link href="/for-nonprofits/">Apply to be listed</Link>
              </div>
            </section>

            {/* 15 · closing photo */}
            <section className="dc-section">
              <div className="dc-close-photo dc-reveal">
                <Image
                  src="/brand/take-action-kids.jpg"
                  alt="Joyful children smiling and giving peace signs to the camera"
                  width={1600}
                  height={900}
                  sizes="(max-width: 1180px) 100vw, 1132px"
                />
                <div className="dc-close-inner">
                  <p className="dc-close-eyebrow">Take action</p>
                  <h2>Your next donation could change one of these stories.</h2>
                  <p className="dc-close-sub">
                    {stats.causes} verified causes in {stats.countries} countries. {stats.feePercent}% platform fee, sent straight
                    on the blockchain.
                  </p>
                  <a href="#dcStepBrowse" id="dcCtaBrowseLink">
                    Find a cause to support
                  </a>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* 16 · donate by country (outside .dc-root on live too) */}
      <CountryCarousel cards={countryCards} />
    </>
  );
}
