import type { MetadataRoute } from "next";
import { getCategories, getCauseSummaries } from "@/lib/data";
import { listPages, listPosts } from "@/lib/content";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [causes, cats, guides, posts, pages] = await Promise.all([
    getCauseSummaries(),
    getCategories(),
    listPages("guide"),
    listPosts(),
    listPages("page"),
  ]);
  const u = (p: string) => `${site.url}${p}`;
  const staticPaths = ["/", "/donate/", "/causes/", "/donate-by-country/", "/faq/", "/contact/", "/for-nonprofits/", "/track/"];
  const pageMod = new Map(pages.map((p) => [p.path, p.modified]));
  return [
    ...staticPaths.map((p) => ({ url: u(p), lastModified: pageMod.get(p), priority: p === "/" ? 1 : 0.8 })),
    ...pages
      .filter((p) => !staticPaths.includes(p.path))
      .map((p) => ({ url: u(p.path), lastModified: p.modified, priority: 0.6 })),
    ...cats.map((c) => ({ url: u(`/causes/${c.slug}/`), priority: 0.7 })),
    ...causes.map((c) => ({ url: u(`/cause/${c.slug}/`), priority: 0.6 })),
    ...guides.map((g) => ({ url: u(g.path), lastModified: g.modified, priority: 0.6 })),
    ...posts.map((p) => ({ url: u(p.path), lastModified: p.modified, priority: 0.6 })),
  ];
}
