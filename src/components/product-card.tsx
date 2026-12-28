import { Link } from "@tanstack/react-router";

import { BuyButton } from "@/components/buy-button";
import { formatPrice, safeImageUrl, type Product } from "@/lib/catalog";

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const image = safeImageUrl(product.images[0]);

  return (
    <article className="product-glow-border group flex flex-col overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-1 active:scale-[0.99]">
      <Link
        to="/product/$productId"
        params={{ productId: product.id }}
        className="relative block aspect-square overflow-hidden bg-muted"
        aria-label={product.name}
      >
        {image ? (
          <img
            src={image}
            alt={product.name}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
        <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5">
          <Link
            to="/product/$productId"
            params={{ productId: product.id }}
            className="transition-colors hover:text-brand-ink"
          >
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto flex flex-wrap items-baseline gap-2">
          <span className="font-display text-lg font-bold tabular-nums">
            {formatPrice(product.price)}
          </span>
        </div>
        <BuyButton product={product} className="mt-1.5 w-full" />
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  priorityCount = 0,
}: {
  products: Product[];
  priorityCount?: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < priorityCount} />
      ))}
    </div>
  );
}
