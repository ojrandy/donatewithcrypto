import Link from "next/link";
import type { ContentPage } from "@/lib/content";
import { ContentHtml, JsonLd, PageHero } from "./ui";
import { site } from "@/lib/site";

const slugify = (s: string) =>
  s.toLowerCase().replace(/&[a-z]+;/g, "").replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Ensures every <h2> has an id and returns a table of contents. */
export function withToc(html: string) {
  const toc: { id: string; text: string }[] = [];
  const used = new Set<string>();
  const out = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (_m, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "’").trim();
    let id = attrs.match(/id="([^"]+)"/)?.[1];
    if (!id) {
      id = slugify(text) || `section-${toc.length + 1}`;
      while (used.has(id)) id += "-2";
      attrs += ` id="${id}"`;
    }
    used.add(id);
    toc.push({ id, text });
    return `<h2${attrs}>${inner}</h2>`;
  });
  return { html: out, toc };
}

export function Article({
  page,
  crumbs,
  aside,
  after,
}: {
  page: ContentPage;
  crumbs: { href: string; label: string }[];
  aside?: React.ReactNode;
  after?: React.ReactNode;
}) {
  const { html, toc } = withToc(page.html);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": page.kind === "guide" ? "Article" : "WebPage",
          headline: page.hero.title,
          name: page.seo.title,
          description: page.seo.description,
          url: `${site.url}${page.path}`,
          dateModified: page.modified,
          publisher: { "@id": `${site.url}/#organization` },
          ...(page.kind === "guide" ? { author: { "@id": `${site.url}/#organization` } } : {}),
        }}
      />
      {page.faq.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
      )}
      <PageHero
        eyebrow={page.hero.eyebrow || (page.kind === "guide" ? "Guide" : undefined)}
        title={page.hero.title}
        lede={page.hero.lede || (page.kind === "guide" ? page.seo.description : undefined)}
        updated={page.hero.updated}
        crumbs={crumbs}
      />
      <div className="container-x grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_280px]">
        <ContentHtml html={html} className="min-w-0 max-w-3xl" />
        <aside className="hidden lg:block">
          <div className="sticky top-28 space-y-6">
            {toc.length > 2 && (
              <nav aria-label="On this page" className="rounded-2xl border border-line bg-white p-5">
                <p className="eyebrow mb-3">On this page</p>
                <ul className="space-y-2 text-sm">
                  {toc.map((t) => (
                    <li key={t.id}>
                      <a href={`#${t.id}`} className="block leading-snug text-ink-2 hover:text-amber-deep">
                        {t.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            {aside ?? (
              <div className="rounded-2xl bg-navy p-5 text-white">
                <p className="font-bold">Ready to give?</p>
                <p className="mt-1 text-sm text-white/70">280 vetted causes · 0% platform fee</p>
                <Link href="/donate/" className="btn btn-primary mt-4 w-full">
                  Donate now
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
      {after}
    </>
  );
}
