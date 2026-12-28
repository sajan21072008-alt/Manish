import { describe, expect, it } from "vitest";

import {
  discountPercent,
  formatPrice,
  isPriceRange,
  matchesPriceRange,
  orderCheckoutSchema,
  productInputSchema,
  safeHref,
  safeImageUrl,
} from "@/lib/catalog";

const valid = {
  name: "Vintage Linen Shirt",
  description: "",
  price: 2499,
  original_price: null,
  category: "fashion",
  images: ["https://example.com/a.jpg"],
  is_featured: false,
  is_trending: false,
};

describe("prices", () => {
  it("shows rupees without paise", () => {
    expect(formatPrice(1299)).toBe("₹1,299");
  });

  it("shows a discount only when the original price is higher", () => {
    expect(discountPercent(2499, 4999)).toBe(50);
    expect(discountPercent(999, 999)).toBeNull();
    expect(discountPercent(999, null)).toBeNull();
  });

  it("matches continuous price ranges cleanly across boundaries", () => {
    expect(isPriceRange("under-500")).toBe(true);
    expect(isPriceRange("invalid")).toBe(false);
    expect(matchesPriceRange(499.5, "under-500")).toBe(true);
    expect(matchesPriceRange(500, "under-500")).toBe(false);
    expect(matchesPriceRange(500, "500-1000")).toBe(true);
    expect(matchesPriceRange(1000, "500-1000")).toBe(true);
    expect(matchesPriceRange(1000.5, "1000-2000")).toBe(true);
    expect(matchesPriceRange(2500, "2000-5000")).toBe(true);
    expect(matchesPriceRange(5001, "above-5000")).toBe(true);
  });
});

describe("adding a product", () => {
  it("accepts a name, image, price and category without marketplace fields", () => {
    expect(productInputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects negative prices", () => {
    expect(productInputSchema.safeParse({ ...valid, price: -10 }).success).toBe(false);
  });

  it("needs at least one image", () => {
    expect(productInputSchema.safeParse({ ...valid, images: [] }).success).toBe(false);
  });
});

describe("order checkout validation", () => {
  it("accepts valid customer order details with optional Address 2 and Mobile 2", () => {
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "",
        mobile_1: "9876543210",
        mobile_2: "",
        payment_method: "cod",
      }).success,
    ).toBe(true);
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "Near Central Park, Bengaluru 560001",
        mobile_1: "9876543210",
        mobile_2: "9123456789",
        payment_method: "cod",
      }).success,
    ).toBe(true);
  });

  it("rejects missing required address, non-10-digit mobile, or invalid payment method", () => {
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha",
        address_line_1: "hi",
        address_line_2: "Bengaluru",
        mobile_1: "123",
        payment_method: "cod",
      }).success,
    ).toBe(false);
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "",
        mobile_1: "98765432101",
        payment_method: "cod",
      }).success,
    ).toBe(false);
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "",
        mobile_1: "9876543210",
        mobile_2: "98765432101",
        payment_method: "cod",
      }).success,
    ).toBe(false);
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "Indiranagar, Bengaluru",
        mobile_1: "9876543210",
        payment_method: "card",
      }).success,
    ).toBe(false);
  });
});

describe("safe URL and image validation", () => {
  it("allows valid https links and rejects unsafe schemes or embedded credentials", () => {
    expect(safeHref("https://example.com/item")).toBe("https://example.com/item");
    expect(safeHref("http://example.com/item")).toBeNull();
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeHref("https://user:pass@evil.example/item")).toBeNull();
    expect(safeHref('https://example.com/"onclick=alert(1)')).toBeNull();
  });

  it("allows https images and flat /images/ assets while blocking traversal and data URLs", () => {
    expect(safeImageUrl("https://cdn.example.com/photo.jpg")).toBe(
      "https://cdn.example.com/photo.jpg",
    );
    expect(safeImageUrl("/images/demo-headphones.jpg")).toBe("/images/demo-headphones.jpg");
    expect(safeImageUrl("/api/public/fb-image/abc123XYZ_456")).toBe(
      "/api/public/fb-image/abc123XYZ_456",
    );
    expect(safeImageUrl("/api/public/fb-image/../secret")).toBeNull();
    expect(safeImageUrl("/api/public/fb-image/short")).toBeNull();
    expect(safeImageUrl("/images/../secret.jpg")).toBeNull();
    expect(safeImageUrl("/images/sub/photo.jpg")).toBeNull();
    expect(safeImageUrl("http://insecure.example.com/photo.jpg")).toBeNull();
    expect(safeImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBeNull();
  });
});
