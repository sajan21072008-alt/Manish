import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { DealMarquee } from "@/components/deal-marquee";
import { ProductGrid } from "@/components/product-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isPriceRange, PRICE_RANGES } from "@/lib/catalog";
import {
  demoSeedQuery,
  filterShowcaseProducts,
  productListQuery,
  recentProductsQuery,
  showcaseSettingsQuery,
} from "@/lib/products.queries";
import { cn } from "@/lib/utils";

export interface ShopSearch {
  q?: string;
  price?: string;
}

type ShopPatch = { [K in keyof ShopSearch]?: ShopSearch[K] | undefined };

export function cleanSearch(input: ShopPatch): ShopSearch {
  const out: ShopSearch = {};
  const q = input.q?.trim().slice(0, 100);
  if (q) out.q = q;
  if (isPriceRange(input.price)) out.price = input.price;
  return out;
}

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): ShopSearch => {
    const q = s["q"];
    const price = s["price"];
    return cleanSearch({
      q: typeof q === "string" ? q : undefined,
      price: typeof price === "string" ? price : undefined,
    });
  },
  loaderDeps: ({ search }) => ({
    q: search.q,
    price: search.price,
  }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(productListQuery(cleanSearch(deps))),
      context.queryClient.ensureQueryData(recentProductsQuery),
      context.queryClient.ensureQueryData(showcaseSettingsQuery),
      context.queryClient.ensureQueryData(demoSeedQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Aestholic — Curated Fashion & Essentials" },
      {
        name: "description",
        content: "Browse curated products on Aestholic. Simple pricing, add to cart, and buy directly.",
      },
      { property: "og:title", content: "Aestholic — Curated Fashion & Essentials" },
      {
        property: "og:description",
        content: "Browse curated products on Aestholic. Add to cart and place your order in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShopPage,
  errorComponent: ShopError,
  notFoundComponent: () => (
    <p className="p-10 text-center text-muted-foreground">Page not found.</p>
  ),
});

function ShopError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-bold">We couldn't load the products</h1>
      <p className="mt-2 text-muted-foreground">Please refresh the page to try again.</p>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition duration-200 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
        active
          ? "border-ring/60 bg-brand-gradient text-on-brand shadow-glow"
          : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function ShopPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(productListQuery(search));
  const { data: recent } = useSuspenseQuery(recentProductsQuery);
  const { data: showcaseSettings } = useSuspenseQuery(showcaseSettingsQuery);
  const { data: demoSeeded } = useSuspenseQuery(demoSeedQuery);
  const showcaseProducts = filterShowcaseProducts(recent, showcaseSettings);
  const [text, setText] = useState(search.q ?? "");

  function update(patch: ShopPatch) {
    void navigate({
      to: ".",
      search: (prev) => cleanSearch({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });
  }

  useEffect(() => {
    setText(search.q ?? "");
  }, [search.q]);

  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === (search.q ?? "")) return;
    const timer = window.setTimeout(() => {
      void navigate({
        to: ".",
        search: (prev) => cleanSearch({ ...prev, q: trimmed || undefined }),
        replace: true,
        resetScroll: false,
      });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [text, search.q, navigate]);

  const hasFilters = Boolean(search.q || search.price);

  return (
    <div>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-brand-wash opacity-70" aria-hidden="true" />
        <div className="relative mx-auto max-w-6xl px-4 pt-6 sm:pt-8">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
              Welcome to <span className="text-brand-gradient">Aestholic</span>
            </h1>
            <p className="mx-auto mt-2.5 max-w-2xl text-base font-medium text-muted-foreground sm:text-lg">
              Premium limited products with affordable prices across accessories
            </p>
          </div>
        </div>
        <div className="relative mt-5 w-full overflow-hidden bg-black sm:mt-6">
          <div className="aspect-video w-full">
            <video
              className="pointer-events-none block h-full w-full select-none object-cover"
              autoPlay
              muted
              loop
              playsInline
              disablePictureInPicture
              preload="auto"
              poster="/assets/zed-buy-intro-poster.jpg"
              aria-label="Aestholic brand intro video"
            >
              <source src="/assets/zed-buy-intro.mp4" type="video/mp4" />
              <source
                src="/assets/aistudio/Untitled_2026-12-22_20.13.00_77e1a6c7.mp4"
                type='video/mp4; codecs="hvc1"'
              />
            </video>
          </div>
        </div>
        <div className="relative mx-auto max-w-6xl px-4">
          <div className="search-travel-border mx-auto mt-6 max-w-xl sm:mt-7">
            <div className="relative z-10 rounded-full bg-background">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 z-20 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                maxLength={100}
                className="h-11 rounded-full border-0 bg-background pl-11 pr-4 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
          </div>
        </div>
        <div className="relative pb-6 sm:pb-8">
          <DealMarquee products={showcaseProducts} showDemoFallback={!demoSeeded} />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <div
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Price"
        >
          <Chip active={!search.price} onClick={() => update({ price: undefined })}>
            All prices
          </Chip>
          {PRICE_RANGES.map((r) => (
            <Chip
              key={r.value}
              active={search.price === r.value}
              onClick={() => update({ price: r.value })}
            >
              {r.label}
            </Chip>
          ))}
        </div>

        <div className="mb-5 mt-6 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {data.total} {data.total === 1 ? "product" : "products"}
          </p>
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={() => {
                setText("");
                void navigate({ to: ".", search: {}, replace: true, resetScroll: false });
              }}
            >
              <X /> Clear filters
            </Button>
          ) : null}
        </div>

        {data.items.length > 0 ? (
          <ProductGrid products={data.items} priorityCount={4} />
        ) : (
          <div className="rounded-2xl border border-dashed p-12 text-center">
            <p className="font-semibold">No products match</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different search or clear the filters.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
