import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Aestholic" },
      {
        name: "description",
        content: "Learn about Aestholic and how direct ordering works.",
      },
      { property: "og:title", content: "About — Aestholic" },
      {
        property: "og:description",
        content: "Learn about Aestholic and our curated collection.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-brand-wash opacity-70" aria-hidden="true" />
        <div className="relative mx-auto max-w-3xl px-4 py-12">
          <h1 className="text-4xl font-extrabold sm:text-5xl">About Aestholic</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Curated fashion, accessories, and everyday essentials in one place.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-12">
        <section aria-labelledby="why-aestholic-heading">
          <h2 id="why-aestholic-heading" className="text-2xl font-bold">
            Why shop with Aestholic
          </h2>
          <ol className="mt-6 space-y-6">
            <li className="glow-card p-5">
              <p className="font-display text-sm font-bold text-brand-ink">01</p>
              <h3 className="mt-1 font-display text-lg font-bold">Thoughtfully curated picks</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Every piece on Aestholic is selected for quality, silhouette, and everyday value—no
                endless clutter to dig through.
              </p>
            </li>
            <li className="glow-card p-5">
              <p className="font-display text-sm font-bold text-brand-ink">02</p>
              <h3 className="mt-1 font-display text-lg font-bold">Simple cart &amp; direct ordering</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Browse clear images and transparent pricing, add items to your bag, or tap Buy to
                submit your delivery details in seconds.
              </p>
            </li>
            <li className="glow-card p-5">
              <p className="font-display text-sm font-bold text-brand-ink">03</p>
              <h3 className="mt-1 font-display text-lg font-bold">Direct &amp; transparent</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                No third-party redirects or middlemen—just clean photos, honest pricing, and a
                simple bag checkout.
              </p>
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
