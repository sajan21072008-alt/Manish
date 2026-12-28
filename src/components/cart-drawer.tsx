import { useMutation } from "@tanstack/react-query";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/hooks/use-cart";
import { formatPrice, MAX_CART_ITEM_QTY, orderCheckoutSchema } from "@/lib/catalog";
import { db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-reporting";

const ORDER_COOLDOWN_MS = 15_000;
const LAST_ORDER_KEY = "aestholic_last_order_at";

const EMPTY_FORM = {
  customer_name: "",
  customer_email: "",
  customer_phone: "",
  shipping_address: "",
  note: "",
};

export function CartDrawer() {
  const {
    items,
    itemCount,
    totalAmount,
    isOpen,
    drawerView,
    setDrawerView,
    closeCart,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  const placeOrder = useMutation({
    mutationFn: async (input: typeof EMPTY_FORM) => {
      const orderItems = items.slice(0, 10).map((item) => ({
        product_id: item.id.slice(0, 128),
        name: item.name.slice(0, 200),
        price: Math.max(0, Math.min(99999999, Number(item.price))),
        qty: Math.max(1, Math.min(MAX_CART_ITEM_QTY, Math.floor(item.qty))),
      }));
      const computedCount = orderItems.reduce((sum, i) => sum + i.qty, 0);
      const computedTotal = Math.round(
        orderItems.reduce((sum, i) => sum + i.price * i.qty, 0) * 100,
      ) / 100;

      try {
        const ref = await addDoc(collection(db, "orders"), {
          customer_name: input.customer_name,
          customer_email: input.customer_email,
          customer_phone: input.customer_phone,
          shipping_address: input.shipping_address,
          note: input.note,
          items: orderItems,
          item_count: computedCount,
          total_amount: computedTotal,
          status: "pending",
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
        try {
          window.sessionStorage.setItem(LAST_ORDER_KEY, String(Date.now()));
        } catch {
          // Ignore storage errors.
        }
        return ref.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "orders");
      }
    },
    onSuccess: (orderId) => {
      setPlacedOrderId(orderId);
      setForm(EMPTY_FORM);
      setErrors({});
      clearCart();
      toast.success("Order placed! We'll reach out soon to confirm.");
    },
    onError: () => {
      toast.error("Couldn't place your order. Please try again.");
    },
  });

  function handleOpenChange(open: boolean) {
    if (!open) {
      closeCart();
      if (placedOrderId) setPlacedOrderId(null);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (placeOrder.isPending || items.length === 0) return;

    try {
      const last = Number(window.sessionStorage.getItem(LAST_ORDER_KEY) ?? "0");
      if (Number.isFinite(last) && last > 0 && Date.now() - last < ORDER_COOLDOWN_MS) {
        const waitSec = Math.ceil((ORDER_COOLDOWN_MS - (Date.now() - last)) / 1000);
        toast.error(`Please wait ${waitSec}s before placing another order.`);
        return;
      }
    } catch {
      // Continue if storage is unavailable.
    }

    const parsed = orderCheckoutSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    placeOrder.mutate(parsed.data);
  }

  const fieldError = (key: string) =>
    errors[key] ? <p className="text-xs text-destructive">{errors[key]}</p> : null;

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-5 text-left">
          <div className="flex items-center gap-2 pr-6">
            {drawerView === "checkout" && !placedOrderId && items.length > 0 ? (
              <button
                type="button"
                onClick={() => setDrawerView("cart")}
                aria-label="Back to cart"
                className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ArrowLeft className="size-4" />
              </button>
            ) : null}
            <SheetTitle className="font-display text-xl">
              {placedOrderId
                ? "Order confirmed"
                : drawerView === "checkout"
                  ? "Complete order"
                  : `Your bag (${itemCount})`}
            </SheetTitle>
          </div>
          <SheetDescription>
            {placedOrderId
              ? "We've received your order details."
              : drawerView === "checkout"
                ? "Enter your delivery details. No online card payment is charged here."
                : "Review your picks before placing an order."}
          </SheetDescription>
        </SheetHeader>

        {placedOrderId ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
            <h3 className="mt-4 font-display text-2xl font-bold">Thank you for your order</h3>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              Reference ID: <span className="font-medium text-foreground">{placedOrderId.slice(0, 8).toUpperCase()}</span>
            </p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
              We'll contact you by phone or email to confirm availability, shipping, and payment.
            </p>
            <Button
              className="mt-7 rounded-full border border-border bg-brand-gradient px-7 text-on-brand hover:brightness-[0.98]"
              onClick={() => handleOpenChange(false)}
            >
              Continue shopping
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <ShoppingBag className="size-10 text-muted-foreground/60" aria-hidden="true" />
            <p className="mt-4 font-medium">Your bag is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add items from the store to buy them together.
            </p>
            <Button variant="outline" className="mt-6 rounded-full" onClick={() => closeCart()}>
              Browse products
            </Button>
          </div>
        ) : drawerView === "cart" ? (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <ul className="space-y-4">
                {items.map((item) => (
                  <li key={item.id} className="flex gap-3.5 border-b pb-4 last:border-b-0 last:pb-0">
                    <div className="size-20 shrink-0 overflow-hidden rounded-xl border bg-muted">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="size-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug">
                          {item.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="shrink-0 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-full border bg-card">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.qty - 1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:text-foreground"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="min-w-7 text-center text-xs font-semibold tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.qty + 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            disabled={item.qty >= MAX_CART_ITEM_QTY}
                            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:text-foreground disabled:opacity-40"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <span className="font-display text-sm font-bold tabular-nums">
                          {formatPrice(item.price * item.qty)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <SheetFooter className="flex-col gap-3 border-t bg-card/60 px-6 py-5 sm:flex-col sm:space-x-0">
              <div className="flex w-full items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Subtotal</span>
                <span className="font-display text-xl font-bold tabular-nums">
                  {formatPrice(totalAmount)}
                </span>
              </div>
              <Button
                size="lg"
                className="w-full rounded-full border border-border bg-brand-gradient text-on-brand shadow-glow hover:brightness-[0.98]"
                onClick={() => setDrawerView("checkout")}
              >
                Buy now
              </Button>
              <button
                type="button"
                onClick={clearCart}
                className="text-center text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                Clear bag
              </button>
            </SheetFooter>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="rounded-xl border bg-muted/40 p-3.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-3">
                      <span className="truncate text-foreground/90">
                        {item.qty}× {item.name}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatPrice(item.price * item.qty)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex justify-between border-t pt-2.5 font-display text-base font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(totalAmount)}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-name">Full name</Label>
                <Input
                  id="co-name"
                  value={form.customer_name}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Your name"
                  onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
                />
                {fieldError("customer_name")}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="co-email">Email</Label>
                  <Input
                    id="co-email"
                    type="email"
                    value={form.customer_email}
                    maxLength={255}
                    autoComplete="email"
                    placeholder="you@example.com"
                    onChange={(e) => setForm((f) => ({ ...f, customer_email: e.target.value }))}
                  />
                  {fieldError("customer_email")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="co-phone">Phone / WhatsApp</Label>
                  <Input
                    id="co-phone"
                    type="tel"
                    inputMode="tel"
                    value={form.customer_phone}
                    maxLength={25}
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    onChange={(e) => setForm((f) => ({ ...f, customer_phone: e.target.value }))}
                  />
                  {fieldError("customer_phone")}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-address">Delivery address</Label>
                <Textarea
                  id="co-address"
                  rows={3}
                  value={form.shipping_address}
                  maxLength={500}
                  autoComplete="street-address"
                  placeholder="House/flat, street, city, state, PIN code"
                  onChange={(e) => setForm((f) => ({ ...f, shipping_address: e.target.value }))}
                />
                {fieldError("shipping_address")}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-note">Note (optional)</Label>
                <Input
                  id="co-note"
                  value={form.note}
                  maxLength={1000}
                  placeholder="Size preference or delivery note"
                  onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                />
                {fieldError("note")}
              </div>
            </div>

            <SheetFooter className="border-t bg-card/60 px-6 py-4 sm:flex-col sm:space-x-0">
              <Button
                type="submit"
                size="lg"
                disabled={placeOrder.isPending}
                className="w-full rounded-full border border-border bg-brand-gradient text-on-brand shadow-glow hover:brightness-[0.98]"
              >
                {placeOrder.isPending ? "Placing order…" : `Place order · ${formatPrice(totalAmount)}`}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
