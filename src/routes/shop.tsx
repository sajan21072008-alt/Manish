import { createFileRoute, redirect } from "@tanstack/react-router";

import { cleanSearch, type ShopSearch } from "@/routes/index";

// Redirect legacy /shop links to the single storefront page at /.
export const Route = createFileRoute("/shop")({
  validateSearch: (s: Record<string, unknown>): ShopSearch => {
    const q = s["q"];
    const price = s["price"];
    return cleanSearch({
      q: typeof q === "string" ? q : undefined,
      price: typeof price === "string" ? price : undefined,
    });
  },
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search, replace: true });
  },
});
