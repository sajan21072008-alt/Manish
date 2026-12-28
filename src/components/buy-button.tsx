import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { recordBuyClick } from "@/lib/analytics";
import type { Product } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export function BuyButton({
  product,
  size = "default",
  className,
}: {
  product: Pick<Product, "id" | "name" | "price" | "images">;
  size?: "default" | "lg";
  className?: string;
}) {
  const { buyNow, addItem, openCart } = useCart();

  function handleAddToCart() {
    const ok = addItem(product, 1);
    if (ok) {
      toast.success("Added to bag", {
        action: {
          label: "View bag",
          onClick: () => openCart("cart"),
        },
      });
    }
  }

  function handleBuyNow() {
    void recordBuyClick(product.id);
    buyNow(product);
  }

  const height = size === "lg" ? "h-12 text-base" : "h-9 text-xs sm:text-sm";

  return (
    <div className={cn("flex gap-2", className)}>
      <Button
        type="button"
        onClick={handleBuyNow}
        className={cn(
          "flex-1 rounded-full border border-border bg-brand-gradient px-3 font-semibold text-on-brand transition duration-200 hover:brightness-[0.98] active:scale-[0.98]",
          height,
          size === "lg" && "px-7",
        )}
      >
        Buy
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={handleAddToCart}
        aria-label={`Add ${product.name} to cart`}
        className={cn(
          "shrink-0 rounded-full px-3 font-semibold transition duration-200 hover:border-primary/50 hover:bg-secondary active:scale-[0.98]",
          height,
          size === "lg" && "px-6",
        )}
      >
        <ShoppingBag className="size-4" aria-hidden="true" />
        <span className={size === "lg" ? "inline" : "hidden sm:inline"}>Add to cart</span>
      </Button>
    </div>
  );
}
