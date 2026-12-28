import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { addDoc, collection, doc, getDoc, serverTimestamp } from "firebase/firestore";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  LogIn,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import {
  formatPrice,
  MAX_CART_ITEM_QTY,
  orderCheckoutSchema,
  PAYMENT_METHODS,
  type OrderCheckoutInput,
} from "@/lib/catalog";
import { auth, db } from "@/lib/firebase";
import { handleFirestoreError, OperationType } from "@/lib/firestore-reporting";
import { cn } from "@/lib/utils";

const ORDER_COOLDOWN_MS = 15_000;
const LAST_ORDER_KEY = "aestholic_last_order_at";

const EMPTY_FORM: OrderCheckoutInput = {
  customer_name: "",
  address_line_1: "",
  address_line_2: "",
  mobile_1: "",
  mobile_2: "",
  payment_method: "cod",
};

export function CartDrawer() {
  const { user, ready: authReady } = useAuth();
  const {
    items,
    itemCount,
    totalAmount,
    isOpen,
    drawerView,
    setDrawerView,
    closeCart,
    updateQty,
    syncItemPrice,
    removeItem,
    clearCart,
  } = useCart();

  const [form, setForm] = useState<OrderCheckoutInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  // Pre-fill full name from signed-in account when blank.
  useEffect(() => {
    if (!user?.displayName) return;
    setForm((prev) =>
      prev.customer_name.trim() === "" ? { ...prev, customer_name: user.displayName ?? "" } : prev,
    );
  }, [user?.displayName]);

  const placeOrder = useMutation({
    mutationFn: async (input: OrderCheckoutInput) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.emailVerified || !currentUser.email) {
        throw new Error("AUTH_REQUIRED");
      }

      const candidateItems = items.slice(0, 10);
      const verifiedItems: { product_id: string; name: string; price: number; qty: number }[] = [];

      for (const item of candidateItems) {
        let snap;
        try {
          snap = await getDoc(doc(db, "products", item.id));
        } catch (error) {
          const code =
            error !== null && typeof error === "object" && "code" in error
              ? String((error as { code?: unknown }).code)
              : "unknown";
          console.error("Order product lookup failed:", code, error);
          throw new Error(`PRODUCT_READ_FAILED:${code}`);
        }
        if (!snap.exists()) {
          removeItem(item.id);
          throw new Error(`ITEM_MISSING:${item.name}`);
        }
        const data = snap.data() as Record<string, unknown>;
        const livePrice =
          typeof data["price"] === "number" && Number.isFinite(data["price"])
            ? data["price"]
            : Number.NaN;
        const liveName =
          typeof data["name"] === "string" && data["name"].trim()
            ? data["name"].trim().slice(0, 200)
            : item.name.slice(0, 200);
        if (!Number.isFinite(livePrice) || livePrice < 0 || livePrice > 99_999_999) {
          throw new Error(`ITEM_INVALID:${item.name}`);
        }
        if (Math.abs(livePrice - item.price) > 0.001) {
          syncItemPrice(item.id, liveName, livePrice);
          throw new Error(`PRICE_CHANGED:${liveName}`);
        }
        verifiedItems.push({
          product_id: snap.id.slice(0, 128),
          name: liveName,
          price: livePrice,
          qty: Math.max(1, Math.min(MAX_CART_ITEM_QTY, Math.floor(item.qty))),
        });
      }

      if (verifiedItems.length === 0) throw new Error("EMPTY_CART");

      const computedCount = verifiedItems.reduce((sum, i) => sum + i.qty, 0);
      const computedTotal =
        Math.round(verifiedItems.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100;
      const addr2 = (input.address_line_2 ?? "").trim();
      const combinedAddress = (
        addr2 ? `${input.address_line_1}, ${addr2}` : input.address_line_1
      ).slice(0, 650);

      try {
        const ref = await addDoc(collection(db, "orders"), {
          user_id: currentUser.uid,
          customer_name: input.customer_name,
          customer_email: currentUser.email,
          customer_phone: input.mobile_1,
          address_line_1: input.address_line_1,
          address_line_2: addr2,
          mobile_1: input.mobile_1,
          mobile_2: input.mobile_2 ?? "",
          shipping_address: combinedAddress,
          note: "",
          payment_method: "cod",
          payment_status: "cod_pending",
          razorpay_order_id: "",
          razorpay_payment_id: "",
          items: verifiedItems,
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
        const code =
          error !== null && typeof error === "object" && "code" in error
            ? String((error as { code?: unknown }).code)
            : "unknown";
        console.error("Order write failed:", code, error);
        try {
          handleFirestoreError(error, OperationType.CREATE, "orders");
        } catch {
          // Logged above with structured context.
        }
        throw new Error(`ORDER_WRITE_FAILED:${code}`);
      }
    },
    onSuccess: (orderId) => {
      setPlacedOrderId(orderId);
      setForm({ ...EMPTY_FORM, customer_name: user?.displayName ?? "" });
      setErrors({});
      clearCart();
      toast.success("Order placed with Cash on Delivery!");
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "AUTH_REQUIRED") {
        toast.error("Please sign in with a verified Google account to place your order.");
      } else if (msg === "EMPTY_CART") {
        toast.error("Your bag is empty.");
      } else if (msg.startsWith("ITEM_MISSING:")) {
        toast.error(`"${msg.slice(13)}" is no longer available and was removed from your bag.`);
      } else if (msg.startsWith("ITEM_INVALID:")) {
        toast.error(`"${msg.slice(13)}" can't be ordered right now. Please try another item.`);
      } else if (msg.startsWith("PRICE_CHANGED:")) {
        const name = msg.slice(14) || "An item";
        toast.error(
          `Price updated for "${name}". Review the new total and place your order again.`,
        );
      } else if (msg.startsWith("PRODUCT_READ_FAILED:")) {
        const code = msg.slice(20) || "unknown";
        toast.error(`Couldn't verify product details (${code}). Please refresh and try again.`);
      } else if (msg.startsWith("ORDER_WRITE_FAILED:")) {
        const code = msg.slice(19) || "unknown";
        if (code === "permission-denied") {
          toast.error("Order blocked by store rules (permission-denied). Please share this message.");
        } else if (code === "unavailable") {
          toast.error("No connection to store database (unavailable). Please try again.");
        } else if (code === "unauthenticated") {
          toast.error("Session expired (unauthenticated). Please sign in again.");
        } else {
          toast.error(`Couldn't save your order (${code}). Please try again.`);
        }
      } else {
        toast.error("Couldn't save your order. Please try again.");
      }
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

    if (!user) {
      toast.error("Please sign in first to buy this product.");
      return;
    }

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
      const fieldIdMap: Record<string, string> = {
        customer_name: "co-name",
        address_line_1: "co-addr-1",
        address_line_2: "co-addr-2",
        mobile_1: "co-mobile-1",
        mobile_2: "co-mobile-2",
      };
      let firstKey = "";
      let firstMsg = "";
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !next[key]) {
          next[key] = issue.message;
          if (!firstKey) {
            firstKey = key;
            firstMsg = issue.message;
          }
        }
      }
      setErrors(next);
      if (firstMsg) toast.error(firstMsg);
      const targetId = fieldIdMap[firstKey];
      if (targetId) {
        const el = document.getElementById(targetId);
        el?.focus();
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return;
    }
    setErrors({});
    placeOrder.mutate(parsed.data);
  }

  const clearFieldError = (key: keyof OrderCheckoutInput) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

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
                ? user
                  ? "Fill in all required delivery fields and choose your payment method."
                  : "Sign in to complete your purchase."
                : "Review your picks before placing an order."}
          </SheetDescription>
        </SheetHeader>

        {placedOrderId ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <CheckCircle2 className="size-12 text-success" aria-hidden="true" />
            <h3 className="mt-4 font-display text-2xl font-bold">Thank you for your order</h3>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              Reference ID:{" "}
              <span className="font-medium text-foreground">
                {placedOrderId.slice(0, 8).toUpperCase()}
              </span>
            </p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">Cash on delivery</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              We'll contact you shortly to confirm dispatch and delivery timing.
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
                  <li
                    key={item.id}
                    className="flex gap-3.5 border-b pb-4 last:border-b-0 last:pb-0"
                  >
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
        ) : !authReady ? (
          <div className="flex flex-1 items-center justify-center px-6 py-12 text-sm text-muted-foreground">
            Checking your account…
          </div>
        ) : !user ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="grid size-12 place-items-center rounded-full border bg-secondary">
              <LogIn className="size-5 text-foreground" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold">Sign in to buy</h3>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Please login to your account before placing an order. Your bag items stay saved while
              you sign in.
            </p>
            <Button
              asChild
              size="lg"
              className="mt-6 w-full max-w-xs rounded-full border border-border bg-brand-gradient text-on-brand shadow-glow hover:brightness-[0.98]"
            >
              <Link to="/auth" onClick={() => closeCart()}>
                Login to continue
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="rounded-xl border bg-muted/40 p-3.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {itemCount} {itemCount === 1 ? "item" : "items"} · Signed in as {user.email}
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
                <Label htmlFor="co-name">
                  Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="co-name"
                  required
                  value={form.customer_name}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Your full name"
                  onChange={(e) => {
                    setForm((f) => ({ ...f, customer_name: e.target.value }));
                    clearFieldError("customer_name");
                  }}
                />
                {fieldError("customer_name")}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-addr-1">
                  Address 1 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="co-addr-1"
                  required
                  value={form.address_line_1}
                  maxLength={300}
                  autoComplete="address-line1"
                  placeholder="House / flat no., building, street"
                  onChange={(e) => {
                    setForm((f) => ({ ...f, address_line_1: e.target.value }));
                    clearFieldError("address_line_1");
                  }}
                />
                {fieldError("address_line_1")}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-addr-2">Address 2 (optional)</Label>
                <Input
                  id="co-addr-2"
                  value={form.address_line_2}
                  maxLength={300}
                  autoComplete="address-line2"
                  placeholder="Landmark, area, city, state, PIN code"
                  onChange={(e) => {
                    setForm((f) => ({ ...f, address_line_2: e.target.value }));
                    clearFieldError("address_line_2");
                  }}
                />
                {fieldError("address_line_2")}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="co-mobile-1">
                    Mobile number 1 <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="co-mobile-1"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={form.mobile_1}
                    maxLength={10}
                    autoComplete="tel-national"
                    placeholder="9876543210"
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setForm((f) => ({ ...f, mobile_1: digits }));
                      clearFieldError("mobile_1");
                    }}
                  />
                  {fieldError("mobile_1")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="co-mobile-2">Mobile number 2 (optional)</Label>
                  <Input
                    id="co-mobile-2"
                    type="tel"
                    inputMode="numeric"
                    value={form.mobile_2}
                    maxLength={10}
                    placeholder="Alternate 10-digit number"
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setForm((f) => ({ ...f, mobile_2: digits }));
                      clearFieldError("mobile_2");
                    }}
                  />
                  {fieldError("mobile_2")}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <Label>
                  Payment method <span className="text-destructive">*</span>
                </Label>
                <div className="grid gap-2.5" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = form.payment_method === pm.value;
                    return (
                      <button
                        key={pm.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setForm((f) => ({ ...f, payment_method: "cod" }))}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "border-ring bg-secondary/80 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-ring/60 hover:text-foreground",
                        )}
                      >
                        <Banknote className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                        <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                          {pm.label}
                        </span>
                        <span
                          className={cn(
                            "size-4 shrink-0 rounded-full border-2",
                            active ? "border-foreground bg-foreground" : "border-border",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
                {fieldError("payment_method")}
              </div>
            </div>

            <SheetFooter className="border-t bg-card/60 px-6 py-4 sm:flex-col sm:space-x-0">
              <Button
                type="submit"
                size="lg"
                disabled={placeOrder.isPending}
                className="w-full rounded-full border border-border bg-brand-gradient text-on-brand shadow-glow hover:brightness-[0.98]"
              >
                {placeOrder.isPending
                  ? "Placing order…"
                  : `Place order (COD) · ${formatPrice(totalAmount)}`}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
