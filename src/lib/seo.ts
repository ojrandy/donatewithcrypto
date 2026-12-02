import "server-only";
import type { Metadata } from "next";
import { getLiveSeo } from "@/lib/content";
import { getSiteStats } from "@/lib/data";
import { money, num } from "@/lib/format";
import { site } from "@/lib/site";

// Page <head> = live's Yoast values (T-042, QA-22, D-23): title (absolute — live's separator varies by
// template), description, og/twitter title + description, og:type, image and article times, all from
// content/seo.json. Site-wide figures in that copy are tokens filled from the DB (D-05).
const DEFAULT_IMAGE = { url: "/brand/donatecrypto-bigger-text-scaled.png", alt: site.name };

async function fill(s: string | undefined) {
  if (!s?.includes("{{")) return s;
  const st = await getSiteStats();
  return s
    .replaceAll("{{totalM}}", `$${Math.floor(st.totalDonated / 1_000_000)}M+`)
    .replaceAll("{{total}}", money(st.totalDonated))
    .replaceAll("{{donorsK}}", `${num(Math.floor(st.donors / 1000) * 1000)}+`)
    .replaceAll("{{donors}}", num(st.donors));
}

/** Metadata for a public page. `fallback` is used for pages live doesn't have (new causes, /track/, …). */
export async function liveMetadata(pathname: string, fallback: Metadata = {}): Promise<Metadata> {
  const live = await getLiveSeo(pathname);
  if (!live) return { ...fallback, alternates: { canonical: pathname, ...fallback.alternates } };
  const [title, description, ogTitle, ogDescription] = await Promise.all([fill(live.t), fill(live.d), fill(live.ot ?? live.t), fill(live.od ?? live.d)]);
  const images = [live.img ? { url: live.img } : DEFAULT_IMAGE];
  const og = { title: ogTitle, description: ogDescription, url: pathname, siteName: site.name, locale: "en_US", images };
  return {
    title: { absolute: title! },
    description,
    alternates: { canonical: pathname },
    openGraph:
      live.type === "article"
        ? { ...og, type: "article", publishedTime: live.pub, modifiedTime: live.mod }
        : { ...og, type: "website" },
    twitter: { card: "summary_large_image", title: ogTitle, description: ogDescription },
  };
}
