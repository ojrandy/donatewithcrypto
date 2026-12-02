// Country post ×79 (P-26, T-032): live's Astra single-post layout around the post body (.dc-cp), with
// the original markup from content/posts/<slug>.json `live` (scripts/import-posts.mjs, D-16).
// Styles: post-astra.css (Astra/WordPress class rules matched against the live posts, scoped to
// .dcp-shell, which carries live's body classes) + post.css (live's post blocks, verbatim).
// Tracker figures come from the DB (post-trackers.ts, D-05).
import "@/styles/dc/post-astra.css";
import "@/styles/dc/post.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCauseSummaries, getSiteStats } from "@/lib/data";
import { getPost, listPosts } from "@/lib/content";
import { fillTrackers } from "@/lib/post-trackers";
import { JsonLd } from "@/components/ui";
import { site } from "@/lib/site";

export async function generateStaticParams() {
  const posts = await listPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/donate-by-country/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};
  return liveMetadata(post.path, {
    title: post.seo.title,
    description: post.seo.description || post.excerpt,
    alternates: { canonical: post.path },
    openGraph: {
      type: "article",
      title: post.seo.title,
      images: post.image ? [post.image] : undefined,
      publishedTime: post.date,
      modifiedTime: post.modified,
    },
  });
}

/** Live's <body> classes on a single country post (the post id is left out). */
const BODY =
  "wp-singular post-template-default single single-post single-format-standard wp-custom-logo wp-embed-responsive " +
  "wp-theme-astra dc-country-post ast-desktop ast-narrow-container ast-separate-container ast-no-sidebar astra-4.14.0 " +
  "ast-blog-single-style-1 ast-single-post ast-inherit-site-logo-transparent ast-hfb-header ast-normal-title-enabled " +
  "elementor-default elementor-kit-22";

function Arrow({ next }: { next?: boolean }) {
  return (
    <span aria-hidden="true" className="ahfb-svg-iconset ast-inline-flex svg-baseline">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
        <path
          d={
            next
              ? "M313.941 216H12c-6.627 0-12 5.373-12 12v56c0 6.627 5.373 12 12 12h301.941v46.059c0 21.382 25.851 32.09 40.971 16.971l86.059-86.059c9.373-9.373 9.373-24.569 0-33.941l-86.059-86.059c-15.119-15.119-40.971-4.411-40.971 16.971V216z"
              : "M134.059 296H436c6.627 0 12-5.373 12-12v-56c0-6.627-5.373-12-12-12H134.059v-46.059c0-21.382-25.851-32.09-40.971-16.971L7.029 239.029c-9.373 9.373-9.373 24.569 0 33.941l86.059 86.059c15.119 15.119 40.971 4.411 40.971-16.971V296z"
          }
        />
      </svg>
    </span>
  );
}

export default async function CountryPostPage({ params }: PageProps<"/donate-by-country/[slug]">) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post?.live) notFound();
  const live = post.live;
  const [causes, stats] = await Promise.all([getCauseSummaries(), getSiteStats()]);
  const body = fillTrackers(live.body, causes, live.lang, stats.updated, live.snapshot);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: live.title,
          description: post.seo.description,
          image: post.image ? `${site.url}${post.image}` : undefined,
          inLanguage: live.lang,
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
      {/* Live: <html lang> is the post's language and these classes are on <body>; here they sit on a
          wrapper that post-astra.css is scoped to (D-16). */}
      <div className={`dcp-shell ${BODY}${live.dir === "rtl" ? " dc-rtl" : ""}`} lang={live.lang}>
        <div id="content" className="site-content">
          <div className="ast-container">
            <div id="primary" className="content-area primary">
              <div className="site-main">
                <article
                  className="post type-post status-publish format-standard has-post-thumbnail hentry category-donate-by-country ast-article-single"
                  itemScope
                  itemType="https://schema.org/CreativeWork"
                >
                  <div className="ast-post-format- single-layout-1">
                    <header className="entry-header ">
                      <h1 className="entry-title" itemProp="headline">
                        {live.title}
                      </h1>
                      <div className="entry-meta">
                        By{" "}
                        <span className="posted-by vcard author">
                          {" "}
                          <Link href="/about/" rel="author" className="url fn n" title={`View all posts by ${live.author}`}>
                            {" "}
                            <span className="author-name">{live.author} </span>{" "}
                          </Link>{" "}
                        </span>{" "}
                        /{" "}
                        <span className="posted-on">
                          <span className="published"> {live.published} </span>
                        </span>
                      </div>
                    </header>
                    <div className="entry-content clear" data-ast-blocks-layout="true" itemProp="text">
                      <div className="dc-cp" lang={live.lang} dir={live.dir} dangerouslySetInnerHTML={{ __html: body }} />
                    </div>
                  </div>
                </article>
                {(live.prev || live.next) && (
                  <nav className="navigation post-navigation" aria-label="Posts">
                    <div className="nav-links">
                      {live.prev && (
                        <div className="nav-previous">
                          <Link title={live.prev.title} href={live.prev.href} rel="prev" prefetch={false}>
                            <span className="ast-post-nav" aria-hidden="true">
                              <Arrow /> Previous
                            </span>{" "}
                            <p> {live.prev.title} </p>
                          </Link>
                        </div>
                      )}
                      {live.next && (
                        <div className="nav-next">
                          <Link title={live.next.title} href={live.next.href} rel="next" prefetch={false}>
                            <span className="ast-post-nav" aria-hidden="true">
                              Next <Arrow next />
                            </span>{" "}
                            <p> {live.next.title} </p>
                          </Link>
                        </div>
                      )}
                    </div>
                  </nav>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
