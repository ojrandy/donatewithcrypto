import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, ExternalLink } from "@/components/admin/icons";
import { getDb, schema } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { PageTitle, Panel, sp } from "@/components/admin/ui";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { saveCause } from "../../../actions";

export default async function EditCause({ params, searchParams }: PageProps<"/admin/causes/[slug]">) {
  await requireAdmin();
  const { slug } = await params;
  const saved = sp((await searchParams).saved) === "1";
  const db = await getDb();
  const isNew = slug === "new";
  const [[cause], cats, countries] = await Promise.all([
    isNew ? Promise.resolve([undefined]) : db.select().from(schema.causes).where(eq(schema.causes.slug, slug)),
    db.select().from(schema.categories).orderBy(asc(schema.categories.sort)),
    db.select({ slug: schema.countries.slug, name: schema.countries.name }).from(schema.countries).orderBy(asc(schema.countries.name)),
  ]);
  if (!isNew && !cause) notFound();

  const story = (cause?.story ?? []).map((s) => `## ${s.heading}\n${s.paragraphs.join("\n\n")}`).join("\n\n");
  const p = cause?.partner;

  return (
    <>
      <Link href="/admin/causes/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> All causes
      </Link>
      <PageTitle
        title={isNew ? "New cause" : cause!.name}
        actions={
          !isNew && (
            <Link href={`/cause/${cause!.slug}/`} target="_blank" className="btn btn-ghost px-4 py-2.5 text-sm">
              View on site <ExternalLink size={15} />
            </Link>
          )
        }
      />
      {saved && <p className="mb-5 rounded-lg bg-success-bg px-4 py-3 text-sm font-medium text-success">Saved — the website is updated.</p>}

      <AdminForm action={saveCause} className="grid gap-6 xl:grid-cols-[1fr_380px]">
        {!isNew && <input type="hidden" name="originalSlug" value={cause!.slug} />}
        <div className="space-y-6">
          <Panel title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">Name</label>
                <input id="name" name="name" required defaultValue={cause?.name} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="slug">URL slug</label>
                <input id="slug" name="slug" required defaultValue={cause?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" className="field font-mono text-sm" />
                <p className="mt-1 text-xs text-muted">/cause/<b>slug</b>/ — changing it keeps the old link working.</p>
              </div>
              <div>
                <label className="label" htmlFor="verifiedOn">Verified on</label>
                <input id="verifiedOn" name="verifiedOn" type="date" defaultValue={cause?.verifiedOn ?? ""} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="cat">Category</label>
                <select id="cat" name="categorySlug" required defaultValue={cause?.categorySlug ?? ""} className="field">
                  <option value="" disabled>Choose…</option>
                  {cats.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="country">Country</label>
                <select id="country" name="countrySlug" required defaultValue={cause?.countrySlug ?? ""} className="field">
                  <option value="" disabled>Choose…</option>
                  {countries.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="shortDesc">Short description</label>
                <textarea id="shortDesc" name="shortDesc" required rows={3} defaultValue={cause?.shortDesc} className="field" />
              </div>
            </div>
          </Panel>

          <Panel title="Story">
            <label className="label" htmlFor="story">Sections</label>
            <textarea id="story" name="story" rows={14} defaultValue={story} className="field font-mono text-sm leading-relaxed" />
            <p className="mt-1 text-xs text-muted">
              Start each section with a line like <code>## Why this matters</code>. Separate paragraphs with a blank line.
            </p>
            <label className="label mt-5" htmlFor="funds">What your gift pays for (one per line)</label>
            <textarea id="funds" name="funds" rows={5} defaultValue={(cause?.funds ?? []).join("\n")} className="field text-sm" />
          </Panel>

          <Panel title="Partner organization">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="pn">Name</label>
                <input id="pn" name="partnerName" defaultValue={p?.name} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="pc">Country</label>
                <input id="pc" name="partnerCountry" defaultValue={p?.country} className="field" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="pr">Registration lines (one per line)</label>
                <textarea id="pr" name="partnerRegistrations" rows={2} defaultValue={(p?.registrations ?? []).join("\n")} className="field text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="ps">Summary</label>
                <textarea id="ps" name="partnerSummary" rows={2} defaultValue={p?.summary} className="field text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="pd">Details (one per line, “Label: text”)</label>
                <textarea
                  id="pd"
                  name="partnerDetails"
                  rows={5}
                  defaultValue={(p?.details ?? []).map((d) => `${d.label}: ${d.text}`).join("\n")}
                  className="field text-sm"
                />
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publishing">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="published" defaultChecked={cause?.published ?? true} className="h-4 w-4 accent-[#0E1A3A]" />
              Live on the website
            </label>
            <SubmitButton variant="primary" className="mt-5 w-full">
              {isNew ? "Create cause" : "Save changes"}
            </SubmitButton>
          </Panel>
          <Panel title="Totals">
            <div className="grid grid-cols-2 gap-3">
              {[
                ["totalRaised", "Total raised ($)", cause?.totalRaised ?? 0],
                ["donors", "Donors", cause?.donors ?? 0],
                ["yearRaised", "Raised this year ($)", cause?.yearRaised ?? 0],
                ["yearGoal", "Goal this year ($)", cause?.yearGoal ?? 0],
              ].map(([n, l, v]) => (
                <div key={String(n)}>
                  <label className="label text-xs" htmlFor={String(n)}>{l}</label>
                  <input id={String(n)} name={String(n)} type="number" min={0} defaultValue={Number(v)} className="field text-sm" />
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">Confirming a donation adds to these automatically.</p>
          </Panel>
        </div>
      </AdminForm>
    </>
  );
}
