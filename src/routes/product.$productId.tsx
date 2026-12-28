import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";

import { BuyButton } from "@/components/buy-button";
import { ProductGrid } from "@/components/product-card";
import { formatPrice, safeImageUrl } from "@/lib/catalog";
import { productQuery, recentProductsQuery } from "@/lib/products.queries";
import { cn } from "@/lib/utils";

const PRODUCT_ID = /^[a-zA-Z0-9_-]{1,128}$/;

export const Route = createFileRoute("/product/$productId")({
  loader: async ({ context, params }) => {
    if (!PRODUCT_ID.test(params.productId)) throw notFound();
    const product = await context.queryClient.ensureQueryData(productQuery(params.productId));
    if (!product) throw notFound();
    await context.queryClient.ensureQueryData(recentProductsQuery);
    return { name: product.name, description: product.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Product — Aestholic" }, { name: "robots", content: "noindex" }] };
    }
    const title = `${loaderData.name} — Aestholic`;
    const description =
      loaderData.description.slice(0, 150) || `Explore ${loaderData.name} on Aestholic.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProductPage,
  errorComponent: ProductError,
  notFoundComponent: ProductNotFound,
});

function ProductError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load this product</h1>
      <p className="mt-2 text-muted-foreground">Please refresh the page to try again.</p>
    </div>
  );
}

function ProductNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">Product not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed from the store.</p>
      <Link to="/" className="mt-6 inline-flex font-semibold text-brand-ink hover:underline">
        Browse all products
      </Link>
    </div>
  );
}

function ProductPage() {
  const { productId } = Route.useParams();
  const { data: product } = useSuspenseQuery(productQuery(productId));
  const { data: recent } = useSuspenseQuery(recentProductsQuery);
  const [active, setActive] = useState(0);

  if (!product) return <ProductNotFound />;

  const safeImages = product.images
    .map((src) => safeImageUrl(src))
    .filter((src): src is string => src !== null);
  const mainImage = safeImages[active] ?? safeImages[0] ?? null;
  const moreProducts = recent.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Back to shop
      </Link>

      <div className="mt-5 grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <div className="product-glow-border relative overflow-hidden rounded-2xl">
            {mainImage ? (
              <img
                src={mainImage}
                alt={product.name}
                fetchPriority="high"
                className="aspect-square w-full bg-muted object-cover"
              />
            ) : (
              <div className="aspect-square bg-muted" />
            )}
          </div>
          {safeImages.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {safeImages.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show image ${i + 1}`}
                  aria-pressed={i === active}
                  className={cn(
                    "size-16 shrink-0 overflow-hidden rounded-xl border-2 transition",
                    i === active
                      ? "border-primary"
                      : "border-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="md:py-4">
          <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{product.name}</h1>

          <div className="mt-5 flex flex-wrap items-baseline gap-3">
            <span className="font-display text-4xl font-extrabold tabular-nums">
              {formatPrice(product.price)}
            </span>
          </div>

          {product.description ? (
            <p className="mt-5 whitespace-pre-line leading-relaxed text-muted-foreground">
              {product.description}
            </p>
          ) : null}

          <BuyButton product={product} size="lg" className="mt-8 w-full sm:max-w-md" />
          <p className="mt-3 text-sm text-muted-foreground">
            Add items to your bag or click Buy to enter your delivery details. No online card
            payment is charged here.
          </p>
        </div>
      </div>

      {moreProducts.length > 0 ? (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-5 text-2xl font-bold">
            More from Aestholic
          </h2>
          <ProductGrid products={moreProducts} />
        </section>
      ) : null}
    </div>
  );
}
