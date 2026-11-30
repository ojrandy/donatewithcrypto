import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container-x py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="display mt-3 text-5xl text-ink">We couldn’t find that page</h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-ink-2">
        It may have moved when we rebuilt the site. Try searching our causes or head back home.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/causes/" className="btn btn-primary">
          Browse causes
        </Link>
        <Link href="/" className="btn btn-ghost">
          Go home
        </Link>
      </div>
    </section>
  );
}
