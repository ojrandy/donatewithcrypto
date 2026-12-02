// For nonprofits (P-30, T-035): live's Elementor page (.dcn-root); the application form submits to
// submitApplication (F-04) through ApplyBehavior, which ports live's script (D-19).
import "@/styles/dc/el-for-nonprofits.css";
import type { Metadata } from "next";
import { liveMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { ElPage } from "@/components/el/el-page";
import { ApplyBehavior } from "@/components/el/el-behaviors";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("page", "for-nonprofits");
  return liveMetadata("/for-nonprofits/", {
    title: page?.seo.title ?? "For Nonprofits",
    description: page?.seo.description,
    alternates: { canonical: "/for-nonprofits/" },
  });
}

export default async function ForNonprofitsPage() {
  const page = await getPage("page", "for-nonprofits");
  if (!page?.el) notFound();
  return (
    <ElPage slug="for-nonprofits" el={page.el}>
      <ApplyBehavior />
    </ElPage>
  );
}
