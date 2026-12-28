import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { OverviewPanel } from "@/components/admin/overview-panel";
import { ProductFormDialog } from "@/components/admin/product-form-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatPrice,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  safeImageUrl,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Product,
} from "@/lib/catalog";
import { DEMO_PRODUCTS } from "@/lib/demo-products";
import { db, isBootstrappedAdminEmail } from "@/lib/firebase";
import { deleteFirestoreImagesByUrls } from "@/lib/firestore-images";
import { handleFirestoreError, OperationType } from "@/lib/firestore-reporting";
import {
  demoSeedQuery,
  PAGE_SIZE,
  productListQuery,
  toIsoString,
} from "@/lib/products.queries";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Store admin — Aestholic" },
      { name: "description", content: "Add and manage the products and orders on Aestholic." },
      { property: "og:title", content: "Store admin — Aestholic" },
      { property: "og:description", content: "Add and manage the products and orders on Aestholic." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const tabTriggerClass =
  "relative shrink-0 rounded-none border-b-2 border-transparent bg-transparent px-0 pb-3 pt-1 text-sm font-medium text-muted-foreground shadow-none transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none";

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "Date unavailable";
  return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function AdminPage() {
  const { userId, userEmail, emailVerified } = Route.useRouteContext();

  const role = useQuery({
    queryKey: ["is-admin", userId, userEmail, emailVerified],
    queryFn: async () => {
      if (isBootstrappedAdminEmail(userEmail, emailVerified)) {
        return true;
      }
      if (!emailVerified) return false;
      const adminPath = `admins/${userId}`;
      try {
        const snap = await getDoc(doc(db, "admins", userId));
        return snap.exists();
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, adminPath);
      }
    },
  });

  const orderCount = useQuery({
    queryKey: ["orders", "count"],
    enabled: role.data === true,
    queryFn: async (): Promise<number> => {
      try {
        const snap = await getCountFromServer(collection(db, "orders"));
        return snap.data().count;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, "orders");
      }
    },
  });

  if (role.isPending) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-24 text-center text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  }

  if (role.isError) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="font-medium text-foreground">We couldn't check your access</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Please refresh the page to try again.
        </p>
      </div>
    );
  }

  if (!role.data) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Aestholic
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
            Admin dashboard
          </h1>
          <p className="mt-1.5 truncate text-sm text-muted-foreground">{userEmail}</p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0 rounded-full">
          <Link to="/">
            View store <ExternalLink className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </header>

      <Tabs defaultValue="overview" className="mt-10">
        <div className="overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList className="h-auto w-max min-w-full justify-start gap-6 rounded-none bg-transparent p-0 sm:gap-8">
            <TabsTrigger value="overview" className={tabTriggerClass}>
              Overview
            </TabsTrigger>
            <TabsTrigger value="orders" className={tabTriggerClass}>
              Orders
              {typeof orderCount.data === "number" && orderCount.data > 0 ? (
                <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                  {orderCount.data > 99 ? "99+" : orderCount.data}
                </span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="products" className={tabTriggerClass}>
              Products
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="animate-page-in mt-8 focus-visible:outline-hidden">
          <OverviewPanel />
        </TabsContent>
        <TabsContent value="orders" className="animate-page-in mt-8 focus-visible:outline-hidden">
          <OrdersPanel />
        </TabsContent>
        <TabsContent value="products" className="animate-page-in mt-8 focus-visible:outline-hidden">
          <ProductsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProductsPanel() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const list = useQuery({ ...productListQuery({ page }), placeholderData: keepPreviousData });
  const demoSeed = useQuery(demoSeedQuery);
  const autoSeededRef = useRef(false);

  const seedDemo = useMutation({
    mutationFn: async () => {
      try {
        const batch = writeBatch(db);
        for (const item of DEMO_PRODUCTS) {
          batch.set(doc(collection(db, "products")), {
            ...item,
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          });
        }
        batch.set(doc(db, "settings", "demo_seed"), {
          seeded: true,
          updated_at: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "products");
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["settings", "demo_seed"] }),
      ]);
      toast.success("Demo products added — edit or delete any of them anytime");
    },
    onError: () => toast.error("Could not add demo products. Please try again."),
  });

  const remove = useMutation({
    mutationFn: async (product: Product): Promise<{ failedImages: number }> => {
      const path = `products/${product.id}`;
      try {
        await deleteDoc(doc(db, "products", product.id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
      try {
        const failedImages = await deleteFirestoreImagesByUrls(product.images);
        return { failedImages };
      } catch {
        return { failedImages: product.images.length };
      }
    },
    onSuccess: async ({ failedImages }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["storage-usage"] }),
      ]);
      if (failedImages > 0) {
        toast.warning("Product removed, though some stored images could not be cleaned up.");
      } else {
        toast.success("Product removed");
      }
    },
    onError: () => toast.error("The product wasn't removed. Please try again."),
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  useEffect(() => {
    if (autoSeededRef.current) return;
    if (!list.isSuccess || !demoSeed.isSuccess) return;
    if (total === 0 && !demoSeed.data && !seedDemo.isPending) {
      autoSeededRef.current = true;
      seedDemo.mutate();
    }
  }, [list.isSuccess, demoSeed.isSuccess, demoSeed.data, total, seedDemo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground tabular-nums">
          {total} {total === 1 ? "product" : "products"} in catalog
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          {total === 0 ? (
            <Button
              variant="outline"
              className="rounded-full"
              disabled={seedDemo.isPending}
              onClick={() => seedDemo.mutate()}
            >
              {seedDemo.isPending ? "Adding demos…" : "Add demo products"}
            </Button>
          ) : null}
          <Button
            className="rounded-full border border-border bg-brand-gradient text-on-brand hover:brightness-[0.98]"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Add product
          </Button>
        </div>
      </div>

      {list.isPending ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Loading products…</p>
      ) : list.isError ? (
        <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <p className="text-sm font-medium text-foreground">We couldn't load the products</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Refresh the page to try again.</p>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <p className="font-medium">No products yet</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Add your first product to show it on the store.
          </p>
        </div>
      ) : (
        <ul className="space-y-3.5">
          {items.map((p) => {
            const thumb = safeImageUrl(p.images[0]);
            return (
              <li
                key={p.id}
                className="glow-card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-4 sm:gap-5 sm:px-5 sm:py-4"
              >
                {thumb ? (
                  <img
                    src={thumb}
                    alt=""
                    loading="lazy"
                    className="size-16 shrink-0 rounded-xl bg-muted object-cover"
                  />
                ) : (
                  <div className="size-16 shrink-0 rounded-xl bg-muted" aria-hidden="true" />
                )}
                <div className="min-w-0 space-y-1.5">
                  <Link
                    to="/product/$productId"
                    params={{ productId: p.id }}
                    className="block truncate text-sm font-semibold hover:text-brand-ink sm:text-base"
                  >
                    {p.name}
                  </Link>
                  {p.niche ? (
                    <p className="truncate text-xs text-muted-foreground">{p.niche}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatPrice(p.price)}
                    </span>
                    {p.is_featured ? (
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                        Featured
                      </span>
                    ) : null}
                    {p.is_trending ? (
                      <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                        Trending
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-full px-2.5 text-xs sm:px-3"
                    aria-label={`Edit ${p.name}`}
                    onClick={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="size-3.5" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-full px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive sm:px-3"
                    aria-label={`Remove ${p.name}`}
                    disabled={remove.isPending}
                    onClick={() => setDeleting(p)}
                  >
                    <Trash2 className="size-3.5" />
                    <span className="hidden sm:inline">Remove</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {items.length < total && items.length >= page * PAGE_SIZE ? (
        <div className="pt-2 text-center">
          <Button
            variant="outline"
            className="rounded-full px-6"
            onClick={() => setPage((n) => n + 1)}
          >
            Show more
          </Button>
        </div>
      ) : null}

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => (open ? undefined : setDeleting(null))}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this product?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.name}" will disappear from the store straight away. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleting) remove.mutate(deleting);
                setDeleting(null);
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function isOrderStatus(v: unknown): v is OrderStatus {
  return ORDER_STATUSES.some((s) => s.value === v);
}

function isPaymentMethod(v: unknown): v is PaymentMethod {
  return v === "cod" || v === "razorpay";
}

function isPaymentStatus(v: unknown): v is PaymentStatus {
  return PAYMENT_STATUSES.some((s) => s.value === v);
}

function paymentMethodLabel(method?: PaymentMethod): string {
  if (!method) return "Not specified";
  if (method === "razorpay") return "Online (legacy)";
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;
}

function mapOrderDoc(id: string, data: Record<string, unknown>): Order {
  const rawItems = Array.isArray(data["items"]) ? data["items"] : [];
  const items: OrderItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> =>
      Boolean(entry && typeof entry === "object"),
    )
    .map((entry) => ({
      product_id: typeof entry["product_id"] === "string" ? entry["product_id"] : "",
      name: typeof entry["name"] === "string" ? entry["name"] : "",
      price: typeof entry["price"] === "number" ? entry["price"] : 0,
      qty: typeof entry["qty"] === "number" ? entry["qty"] : 1,
    }));

  return {
    id,
    user_id: typeof data["user_id"] === "string" ? data["user_id"] : undefined,
    customer_name: typeof data["customer_name"] === "string" ? data["customer_name"] : "",
    customer_email: typeof data["customer_email"] === "string" ? data["customer_email"] : "",
    customer_phone: typeof data["customer_phone"] === "string" ? data["customer_phone"] : "",
    address_line_1: typeof data["address_line_1"] === "string" ? data["address_line_1"] : undefined,
    address_line_2: typeof data["address_line_2"] === "string" ? data["address_line_2"] : undefined,
    mobile_1: typeof data["mobile_1"] === "string" ? data["mobile_1"] : undefined,
    mobile_2: typeof data["mobile_2"] === "string" ? data["mobile_2"] : undefined,
    shipping_address: typeof data["shipping_address"] === "string" ? data["shipping_address"] : "",
    note: typeof data["note"] === "string" ? data["note"] : "",
    payment_method: isPaymentMethod(data["payment_method"]) ? data["payment_method"] : undefined,
    payment_status: isPaymentStatus(data["payment_status"]) ? data["payment_status"] : undefined,
    razorpay_order_id:
      typeof data["razorpay_order_id"] === "string" ? data["razorpay_order_id"] : undefined,
    razorpay_payment_id:
      typeof data["razorpay_payment_id"] === "string" ? data["razorpay_payment_id"] : undefined,
    items,
    item_count: typeof data["item_count"] === "number" ? data["item_count"] : items.length,
    total_amount: typeof data["total_amount"] === "number" ? data["total_amount"] : 0,
    status: isOrderStatus(data["status"]) ? data["status"] : "pending",
    created_at: toIsoString(data["created_at"]),
    updated_at: toIsoString(data["updated_at"]),
  };
}

function OrdersPanel() {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState<Order | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Live subscription so incoming customer orders appear immediately in the dashboard.
  useEffect(() => {
    const q = query(collection(db, "orders"), orderBy("created_at", "desc"), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const mapped = snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
        setOrders(mapped);
        setLoading(false);
        setHasError(false);
        if (mapped.length < 100) {
          queryClient.setQueryData(["orders", "count"], mapped.length);
        } else {
          void queryClient.invalidateQueries({ queryKey: ["orders", "count"] });
        }
      },
      (error) => {
        setLoading(false);
        setHasError(true);
        try {
          handleFirestoreError(error, OperationType.LIST, "orders");
        } catch {
          // Error already logged cleanly via handleFirestoreError.
        }
      },
    );
    return () => unsubscribe();
  }, [queryClient]);

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) => {
      const path = `orders/${id}`;
      try {
        await updateDoc(doc(db, "orders", id), {
          status,
          updated_at: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    onSuccess: () => {
      toast.success("Order status updated");
    },
    onError: () => toast.error("Could not update order status."),
  });

  const updatePaymentStatus = useMutation({
    mutationFn: async ({ id, payment_status }: { id: string; payment_status: PaymentStatus }) => {
      const path = `orders/${id}`;
      try {
        await updateDoc(doc(db, "orders", id), {
          payment_status,
          updated_at: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    onSuccess: () => {
      toast.success("Payment status updated");
    },
    onError: () => toast.error("Could not update payment status."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const path = `orders/${id}`;
      try {
        await deleteDoc(doc(db, "orders", id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders", "count"] });
      toast.success("Order deleted");
    },
    onError: () => toast.error("Could not delete order."),
  });

  if (loading) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading orders…</p>;
  }
  if (hasError) {
    return (
      <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
        <p className="text-sm font-medium text-foreground">We couldn't load the orders</p>
        <p className="mt-1.5 text-sm text-muted-foreground">Refresh the page to try again.</p>
      </div>
    );
  }
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
        <p className="font-medium">No orders yet</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Customer orders placed through the bag or Buy button will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground tabular-nums">
        Latest {orders.length} {orders.length === 1 ? "order" : "orders"}, newest first
      </p>
      <ul className="space-y-4">
        {orders.map((o) => {
          const cleanEmail = o.customer_email.replace(/[\r\n]/g, "");
          const cleanMobile1 = (o.mobile_1 || o.customer_phone).replace(/[^\d+\-\s()]/g, "");
          const cleanMobile2 = (o.mobile_2 || "").replace(/[^\d+\-\s()]/g, "");
          return (
            <li key={o.id} className="glow-card space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold">
                    {o.customer_name}{" "}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      #{o.id.slice(0, 8).toUpperCase()}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <a
                      href={`mailto:${encodeURIComponent(cleanEmail)}`}
                      className="text-brand-ink hover:underline"
                    >
                      {cleanEmail}
                    </a>
                    <span>· {cleanMobile1}</span>
                    {cleanMobile2 ? <span>· Alt: {cleanMobile2}</span> : null}
                    <span>· {formatOrderDate(o.created_at)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={o.status}
                    onValueChange={(value) => {
                      if (isOrderStatus(value)) updateStatus.mutate({ id: o.id, status: value });
                    }}
                  >
                    <SelectTrigger className="h-9 w-32 rounded-full text-xs" aria-label="Order status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ORDER_STATUSES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {o.payment_status ? (
                    <Select
                      value={o.payment_status}
                      onValueChange={(value) => {
                        if (isPaymentStatus(value)) {
                          updatePaymentStatus.mutate({ id: o.id, payment_status: value });
                        }
                      }}
                    >
                      <SelectTrigger
                        className="h-9 w-36 rounded-full text-xs"
                        aria-label="Payment status"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full text-destructive hover:text-destructive"
                    aria-label={`Delete order from ${o.customer_name}`}
                    disabled={remove.isPending}
                    onClick={() => setDeleting(o)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/35 p-3.5 text-sm">
                <ul className="space-y-1">
                  {o.items.map((item, idx) => (
                    <li key={`${item.product_id}-${idx}`} className="flex justify-between gap-3">
                      <span className="truncate">
                        {item.qty}× {item.name}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatPrice(item.price * item.qty)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex justify-between border-t pt-2 font-display font-bold">
                  <span>Total ({o.item_count})</span>
                  <span className="tabular-nums">{formatPrice(o.total_amount)}</span>
                </div>
              </div>

              <div className="grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2 sm:gap-x-6">
                <div className="space-y-1">
                  {o.address_line_1 || o.address_line_2 ? (
                    <>
                      {o.address_line_1 ? (
                        <p className="whitespace-pre-line">
                          <span className="font-medium text-foreground">Address 1:</span>{" "}
                          {o.address_line_1}
                        </p>
                      ) : null}
                      {o.address_line_2 ? (
                        <p className="whitespace-pre-line">
                          <span className="font-medium text-foreground">Address 2:</span>{" "}
                          {o.address_line_2}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="whitespace-pre-line">
                      <span className="font-medium text-foreground">Ship to:</span>{" "}
                      {o.shipping_address}
                    </p>
                  )}
                  <p>
                    <span className="font-medium text-foreground">Mobile 1:</span> {cleanMobile1}
                  </p>
                  {cleanMobile2 ? (
                    <p>
                      <span className="font-medium text-foreground">Mobile 2:</span> {cleanMobile2}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1">
                  <p>
                    <span className="font-medium text-foreground">Payment:</span>{" "}
                    {paymentMethodLabel(o.payment_method)}
                  </p>
                  {o.razorpay_order_id ? (
                    <p className="break-all text-xs">
                      <span className="font-medium text-foreground">Razorpay order:</span>{" "}
                      {o.razorpay_order_id}
                    </p>
                  ) : null}
                  {o.razorpay_payment_id ? (
                    <p className="break-all text-xs">
                      <span className="font-medium text-foreground">Razorpay payment:</span>{" "}
                      {o.razorpay_payment_id}
                    </p>
                  ) : null}
                  {o.note ? (
                    <p className="whitespace-pre-line">
                      <span className="font-medium text-foreground">Note:</span> {o.note}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => (open ? undefined : setDeleting(null))}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this order?</AlertDialogTitle>
            <AlertDialogDescription>
              Order from "{deleting?.customer_name}" will be permanently removed. This can't be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleting) remove.mutate(deleting.id);
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
