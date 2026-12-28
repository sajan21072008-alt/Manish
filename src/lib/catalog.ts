import { z } from "zod";

export interface Product {
  id: string;
  name: string;
  description: string;
  niche: string;
  brand: string;
  price: number;
  original_price: number | null;
  images: string[];
  category: string;
  is_featured: boolean;
  is_trending: boolean;
  created_at: string;
  updated_at: string;
}

export interface CategoryItem {
  value: string;
  label: string;
  isCustom?: boolean;
  isStored?: boolean;
  hidden?: boolean;
}

export interface ShowcaseSettings {
  category: string;
  brand: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

export interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";

export const ORDER_STATUSES: readonly { value: OrderStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  note: string;
  items: OrderItem[];
  item_count: number;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export const CATEGORIES: readonly CategoryItem[] = [
  { value: "electronics", label: "Electronics" },
  { value: "accessories", label: "Accessories" },
  { value: "mobile", label: "Mobile" },
  { value: "fashion", label: "Fashion" },
  { value: "home", label: "Home" },
  { value: "beauty", label: "Beauty" },
] as const;

export const CATEGORY_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]*$/;

export function isCategorySlug(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 50 &&
    CATEGORY_SLUG_REGEX.test(value)
  );
}

export function isCategory(value: unknown): value is string {
  return isCategorySlug(value);
}

export const PRICE_RANGES = [
  { value: "under-500", label: "Under ₹500" },
  { value: "500-1000", label: "₹500 – ₹1,000" },
  { value: "1000-2000", label: "₹1,000 – ₹2,000" },
  { value: "2000-5000", label: "₹2,000 – ₹5,000" },
  { value: "above-5000", label: "Above ₹5,000" },
] as const;

export type PriceRangeValue = (typeof PRICE_RANGES)[number]["value"];

export function isPriceRange(value: unknown): value is PriceRangeValue {
  return PRICE_RANGES.some((r) => r.value === value);
}

export function matchesPriceRange(price: number, range: string): boolean {
  if (!Number.isFinite(price) || price < 0) return false;
  switch (range) {
    case "under-500":
      return price < 500;
    case "500-1000":
      return price >= 500 && price <= 1000;
    case "1000-2000":
      return price > 1000 && price <= 2000;
    case "2000-5000":
      return price > 2000 && price <= 5000;
    case "above-5000":
      return price > 5000;
    default:
      return true;
  }
}

export function slugifyCategory(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function mergeCategories(stored: CategoryItem[]): CategoryItem[] {
  const seen = new Map<string, CategoryItem>();
  for (const c of CATEGORIES) {
    seen.set(c.value, { value: c.value, label: c.label, isCustom: false, isStored: false });
  }
  for (const c of stored) {
    if (!isCategorySlug(c.value)) continue;
    const isBuiltIn = CATEGORIES.some((d) => d.value === c.value);
    if (c.hidden) {
      seen.delete(c.value);
      continue;
    }
    seen.set(c.value, {
      value: c.value,
      label: c.label,
      isCustom: !isBuiltIn,
      isStored: true,
    });
  }
  return Array.from(seen.values());
}

export function categoryLabel(value: string, categories?: readonly CategoryItem[]): string {
  const list = categories ?? CATEGORIES;
  const match = list.find((c) => c.value === value);
  if (match) return match.label;
  return value.replace(/[-_]+/g, " ").replace(/^\w/, (ch) => ch.toUpperCase());
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number): string {
  return inr.format(amount);
}

/** Whole-number discount, or null when there is no higher original price. */
export function discountPercent(price: number, originalPrice: number | null): number | null {
  if (originalPrice === null || originalPrice <= price || originalPrice <= 0) return null;
  return Math.round((1 - price / originalPrice) * 100);
}

/** Escapes the wildcard characters of a text search. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export const categoryInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Enter a category name")
    .max(50, "Keep the category name under 50 characters"),
  value: z
    .string()
    .trim()
    .min(1, "Use letters or numbers in the category name")
    .max(50, "Keep the category slug under 50 characters")
    .regex(CATEGORY_SLUG_REGEX, "Use lowercase letters, numbers, hyphens or underscores"),
});

export const showcaseSettingsSchema = z.object({
  category: z
    .string()
    .trim()
    .max(50, "Keep the category under 50 characters")
    .refine((v) => v === "" || isCategorySlug(v), "Choose a valid category"),
  brand: z.string().trim().max(60, "Keep the brand filter under 60 characters"),
});

export type ShowcaseSettingsInput = z.infer<typeof showcaseSettingsSchema>;

const LOCAL_DEMO_IMAGE_REGEX = /^\/images\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(jpg|jpeg|png|webp|avif)$/;
const FIRESTORE_IMAGE_REGEX = /^\/api\/public\/fb-image\/[a-zA-Z0-9_-]{8,64}$/;

/** Validates external links with URL parsing, allowing only https:// without credentials or markup characters. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) return null;
  if (/[\s"'<>]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Allows only valid https:// image URLs, flat /images/ demo assets, or Firestore image paths. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) return null;
  if (/[\s"'<>]/.test(trimmed)) return null;
  if (LOCAL_DEMO_IMAGE_REGEX.test(trimmed) || FIRESTORE_IMAGE_REGEX.test(trimmed)) {
    return trimmed.includes("..") ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const imageRef = z
  .string()
  .trim()
  .min(8, "Image links must start with https:// or /images/")
  .max(2000, "Keep image links under 2000 characters")
  .refine((v) => safeImageUrl(v) !== null, "Image links must start with https:// or /images/");

export const productInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Add a product name")
    .max(200, "Keep the name under 200 characters"),
  description: z.string().trim().max(2000, "Keep the description under 2000 characters"),
  niche: z
    .string()
    .trim()
    .max(80, "Keep the niche under 80 characters")
    .optional()
    .default(""),
  brand: z
    .string()
    .trim()
    .max(60, "Keep the brand under 60 characters")
    .optional()
    .default(""),
  price: z
    .number({ message: "Enter a price" })
    .finite("Enter a valid price")
    .min(0, "Price cannot be negative")
    .max(99999999),
  original_price: z
    .number()
    .finite("Enter a valid price")
    .min(0, "Price cannot be negative")
    .max(99999999)
    .nullable(),
  category: z
    .string()
    .trim()
    .max(50, "Keep the category under 50 characters")
    .regex(CATEGORY_SLUG_REGEX, "Choose a valid category")
    .optional()
    .default("general"),
  images: z.array(imageRef).min(1, "Add at least one image").max(8, "Up to 8 images"),
  is_featured: z.boolean(),
  is_trending: z.boolean(),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export const MAX_CART_LINE_ITEMS = 10;
export const MAX_CART_ITEM_QTY = 20;

const EMAIL_REGEX = /^[^\s@"'<>,;]+@[^\s@"'<>,;]+\.[^\s@"'<>,;]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,25}$/;

export const orderCheckoutSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(1, "Enter your name")
    .max(100, "Keep your name under 100 characters"),
  customer_email: z
    .string()
    .trim()
    .min(5, "Enter a valid email")
    .max(255, "Keep your email under 255 characters")
    .regex(EMAIL_REGEX, "Enter a valid email address"),
  customer_phone: z
    .string()
    .trim()
    .min(7, "Enter a phone number")
    .max(25, "Keep your phone number under 25 characters")
    .regex(PHONE_REGEX, "Enter a valid phone number"),
  shipping_address: z
    .string()
    .trim()
    .min(5, "Enter your delivery address")
    .max(500, "Keep your address under 500 characters"),
  note: z.string().trim().max(1000, "Keep your note under 1000 characters").optional().default(""),
});

export type OrderCheckoutInput = z.infer<typeof orderCheckoutSchema>;
