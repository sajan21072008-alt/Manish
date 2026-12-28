import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import {
  MAX_CART_ITEM_QTY,
  MAX_CART_LINE_ITEMS,
  safeImageUrl,
  type Product,
} from "@/lib/catalog";

const SAFE_PRODUCT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export interface CartItem {
  id: string;
  name: string;
  price: number;
  image: string | null;
  qty: number;
}

export type CartDrawerView = "cart" | "checkout";

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  totalAmount: number;
  isOpen: boolean;
  drawerView: CartDrawerView;
  openCart: (view?: CartDrawerView) => void;
  closeCart: () => void;
  setDrawerView: (view: CartDrawerView) => void;
  addItem: (product: Pick<Product, "id" | "name" | "price" | "images">, qty?: number) => boolean;
  buyNow: (product: Pick<Product, "id" | "name" | "price" | "images">) => void;
  updateQty: (id: string, qty: number) => void;
  syncItemPrice: (id: string, name: string, price: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "aestholic_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

function sanitizeStoredCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const next: CartItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (next.length >= MAX_CART_LINE_ITEMS) break;
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj["id"] === "string" ? obj["id"].trim() : "";
    const name = typeof obj["name"] === "string" ? obj["name"].trim().slice(0, 200) : "";
    const price =
      typeof obj["price"] === "number" &&
      Number.isFinite(obj["price"]) &&
      obj["price"] >= 0 &&
      obj["price"] <= 99_999_999
        ? Math.round(obj["price"] * 100) / 100
        : -1;
    const qty =
      typeof obj["qty"] === "number" && Number.isInteger(obj["qty"]) && obj["qty"] >= 1
        ? Math.min(MAX_CART_ITEM_QTY, obj["qty"])
        : 0;
    const image = safeImageUrl(obj["image"]);
    if (!SAFE_PRODUCT_ID_REGEX.test(id) || seen.has(id) || !name || price < 0 || qty < 1) {
      continue;
    }
    seen.add(id);
    next.push({ id, name, price, image, qty });
  }
  return next;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const itemsRef = useRef<CartItem[]>([]);
  itemsRef.current = items;
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<CartDrawerView>("cart");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setItems(sanitizeStoredCart(JSON.parse(saved)));
      }
    } catch {
      // Ignore malformed storage data.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors.
    }
  }, [items, hydrated]);

  const openCart = useCallback((view: CartDrawerView = "cart") => {
    setDrawerView(view);
    setIsOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsOpen(false);
  }, []);

  const addItem = useCallback(
    (product: Pick<Product, "id" | "name" | "price" | "images">, qty = 1): boolean => {
      if (
        !SAFE_PRODUCT_ID_REGEX.test(product.id) ||
        !Number.isFinite(product.price) ||
        product.price < 0 ||
        product.price > 99_999_999
      ) {
        toast.error("This product can't be added right now.");
        return false;
      }
      const safeQty = Math.max(1, Math.min(MAX_CART_ITEM_QTY, Math.floor(qty)));
      const safePrice = Math.round(product.price * 100) / 100;
      const safeName = product.name.trim().slice(0, 200);
      const thumb = safeImageUrl(product.images[0]);

      const current = itemsRef.current;
      const existingIndex = current.findIndex((item) => item.id === product.id);
      if (existingIndex < 0 && current.length >= MAX_CART_LINE_ITEMS) {
        toast.error(`You can add up to ${MAX_CART_LINE_ITEMS} different items per order.`);
        return false;
      }

      setItems((prev) => {
        const idx = prev.findIndex((item) => item.id === product.id);
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  name: safeName,
                  price: safePrice,
                  image: thumb ?? item.image,
                  qty: Math.min(MAX_CART_ITEM_QTY, item.qty + safeQty),
                }
              : item,
          );
        }
        if (prev.length >= MAX_CART_LINE_ITEMS) return prev;
        return [
          ...prev,
          {
            id: product.id,
            name: safeName,
            price: safePrice,
            image: thumb,
            qty: safeQty,
          },
        ];
      });
      return true;
    },
    [],
  );

  const buyNow = useCallback(
    (product: Pick<Product, "id" | "name" | "price" | "images">) => {
      const ok = addItem(product, 1);
      if (ok) {
        setDrawerView("checkout");
        setIsOpen(true);
      }
    },
    [addItem],
  );

  const updateQty = useCallback((id: string, qty: number) => {
    if (!Number.isFinite(qty) || qty <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    const clamped = Math.min(MAX_CART_ITEM_QTY, Math.floor(qty));
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, qty: clamped } : item)));
  }, []);

  const syncItemPrice = useCallback((id: string, name: string, price: number) => {
    if (
      !SAFE_PRODUCT_ID_REGEX.test(id) ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 99_999_999
    ) {
      return;
    }
    const safeName = name.trim().slice(0, 200);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, name: safeName || item.name, price } : item,
      ),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.qty, 0), [items]);
  const totalAmount = useMemo(
    () => Math.round(items.reduce((sum, item) => sum + item.price * item.qty, 0) * 100) / 100,
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      totalAmount,
      isOpen,
      drawerView,
      openCart,
      closeCart,
      setDrawerView,
      addItem,
      buyNow,
      updateQty,
      syncItemPrice,
      removeItem,
      clearCart,
    }),
    [
      items,
      itemCount,
      totalAmount,
      isOpen,
      drawerView,
      openCart,
      closeCart,
      addItem,
      buyNow,
      updateQty,
      syncItemPrice,
      removeItem,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
