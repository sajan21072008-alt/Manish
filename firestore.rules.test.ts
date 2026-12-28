import { describe, expect, it } from "vitest";

import { orderCheckoutSchema, productInputSchema } from "./src/lib/catalog";
import { contactSchema } from "./src/lib/contact";

/**
 * Mirrors the validation constraints enforced in firestore.rules and
 * firebase-blueprint.json so client validation stays synchronized with rules.
 */
describe("Security rules payload invariants", () => {
  const validProduct = {
    name: "Ceramic Desk Lamp",
    description: "Warm LED desk lamp",
    price: 1299,
    original_price: 1999,
    category: "home" as const,
    platform: "amazon" as const,
    affiliate_url: "https://www.amazon.in/dp/EXAMPLE",
    images: ["https://example.com/lamp.jpg"],
    is_featured: true,
    is_trending: false,
  };

  it("rejects javascript: affiliate links", () => {
    expect(
      productInputSchema.safeParse({ ...validProduct, affiliate_url: "javascript:alert(1)" }).success,
    ).toBe(false);
  });

  it("rejects oversized product names (>200 chars)", () => {
    expect(
      productInputSchema.safeParse({ ...validProduct, name: "a".repeat(201) }).success,
    ).toBe(false);
  });

  it("rejects more than 8 product images", () => {
    expect(
      productInputSchema.safeParse({
        ...validProduct,
        images: Array.from({ length: 9 }, (_, i) => `https://example.com/${i}.jpg`),
      }).success,
    ).toBe(false);
  });

  it("rejects non-HTTPS product images", () => {
    expect(
      productInputSchema.safeParse({ ...validProduct, images: ["javascript:alert(1)"] }).success,
    ).toBe(false);
  });

  it("validates contact messages match Firestore bounds", () => {
    expect(
      contactSchema.safeParse({
        name: "Shopper",
        email: "shopper@example.com",
        message: "Please add running shoes.",
        trap: "",
      }).success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({
        name: "a".repeat(101),
        email: "shopper@example.com",
        message: "Hello",
        trap: "",
      }).success,
    ).toBe(false);
  });

  it("validates order checkout payloads match Firestore bounds", () => {
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "Indiranagar, Bengaluru 560038",
        mobile_1: "9876543210",
        mobile_2: "",
        payment_method: "cod",
      }).success,
    ).toBe(true);
    expect(
      orderCheckoutSchema.safeParse({
        customer_name: "Asha Rao",
        address_line_1: "12 MG Road, Flat 4B",
        address_line_2: "Indiranagar, Bengaluru 560038",
        mobile_1: "9876543210",
        mobile_2: "not-a-phone",
        payment_method: "cod",
      }).success,
    ).toBe(false);
  });
});
