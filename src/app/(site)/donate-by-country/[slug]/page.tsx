import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getCategories, getCauseSummaries, getCountries } from "@/lib/data";
import { getPost, listPosts } from "@/lib/content";
import { Breadcrumbs, CauseCard, ContentHtml, JsonLd } from "@/components/ui";
import { longDate, money } from "@/lib/format";
import { site } from "@/lib/site";

export async function generateStaticParams() {
  const posts = await listPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/donate-by-country/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};
  return {
    title: post.seo.title,
    description: post.seo.description || post.excerpt,
    alternates: { canonical: post.path },
    openGraph: { type: "article", title: post.seo.title, images: post.image ? [post.image] : undefined, publishedTime: post.date, modifiedTime: post.modified },
  };
}

export default async function CountryPostPage({ params }: PageProps<"/donate-by-country/[slug]">) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  const [countries, causes, cats] = await Promise.all([getCountries(), getCauseSummaries(), getCategories()]);
  const country = countries.find((c) => c.slug === post.countrySlug);
  const list = country ? causes.filter((c) => c.countrySlug === country.slug) : [];
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));

  return (
    <article lang={post.lang !== "en" ? post.lang : undefined}>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.hero.title,
          description: post.seo.description,
          image: post.image ? `${site.url}${post.image}` : undefined,
          datePublished: post.date,
          dateModified: post.modified,
          author: { "@id": `${site.url}/#organization` },
          publisher: { "@id": `${site.url}/#organization` },
          mainEntityOfPage: `${site.url}${post.path}`,
        }}
      />
      {post.faq.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: post.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }}
        />
      )}

      <header className="relative overflow-hidden bg-navy text-white">
        {post.image && (
          <>
            <Image src={post.image} alt="" fill priority sizes="100vw" className="object-cover opacity-35" />
            <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/80 to-navy/40" />
          </>
        )}
        <div className="container-x relative py-14 sm:py-20">
          <div className="[&_a:hover]:text-white [&_nav]:text-white/70 [&_span[aria-current]]:text-white">
            <Breadcrumbs
              items={[
                { href: "/donate-by-country/", label: "Donate by country" },
                { href: post.path, label: country?.name ?? post.title },
              ]}
            />
          </div>
          {post.hero.eyebrow && <p className="eyebrow text-amber-2">{post.hero.eyebrow}</p>}
          <h1 className="display mt-3 max-w-4xl text-balance text-4xl sm:text-5xl">{post.hero.title}</h1>
          {post.hero.lede && <p className="mt-5 max-w-3xl text-lg leading-relaxed text-white/80">{post.hero.lede}</p>}
          <p className="mt-5 text-sm text-white/60">
            Published {longDate(post.date)}
            {post.modified.slice(0, 10) !== post.date.slice(0, 10) && <> · Updated {longDate(post.modified)}</>}
          </p>
        </div>
      </header>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-[1fr_320px]">
        <ContentHtml html={post.html} className="max-w-3xl" />
        {country && (
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="card p-6">
              <p className="eyebrow">Giving in {country.name}</p>
              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dd className="display text-3xl text-ink">{list.length}</dd>
                  <dt className="text-sm text-muted">vetted causes</dt>
                </div>
                <div>
                  <dd className="display text-3xl text-ink">{money(country.distributed)}</dd>
                  <dt className="text-sm text-muted">donated since 2021</dt>
                </div>
              </dl>
              <Link href="#country-causes" className="btn btn-primary mt-6 w-full">
                Choose a cause <ArrowRight size={17} />
              </Link>
              <Link href="/donate-by-country/" className="link mt-4 block text-center text-sm">
                All countries
              </Link>
            </div>
          </aside>
        )}
      </div>

      {list.length > 0 && (
        <section id="country-causes" className="border-t border-line bg-cream/50 py-14" lang="en">
          <div className="container-x">
            <h2 className="display text-3xl text-ink">Causes you can support in {country!.name}</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => (
                <li key={c.slug}>
                  <CauseCard cause={c} category={catBySlug.get(c.categorySlug)} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  );
}
