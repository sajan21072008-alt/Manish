import type { ProductInput } from "@/lib/catalog";

/** Starter demo products seeded into Firestore so the admin can fully edit or delete them. */
export const DEMO_PRODUCTS: readonly ProductInput[] = [
  {
    name: "Classic Roman Numeral Dress Watch",
    description:
      "Brushed warm gold round case with an ivory Roman numeral dial, blued hands, and a hand-stitched tan leather strap.",
    niche: "Vintage Watches",
    brand: "Aestholic Atelier",
    price: 2499,
    original_price: 4999,
    category: "accessories",
    images: ["/images/demo-headphones.jpg"],
    is_featured: true,
    is_trending: true,
  },
  {
    name: "Antique Brass & Pearl Cuff Bracelet",
    description:
      "Hand-finished brushed antique brass open cuff inlaid with baroque freshwater pearls for effortless daily wear.",
    niche: "Heirloom Jewelry",
    brand: "Aestholic Atelier",
    price: 1799,
    original_price: 3999,
    category: "accessories",
    images: ["/images/demo-smartwatch.jpg"],
    is_featured: true,
    is_trending: true,
  },
  {
    name: "Oval Tortoiseshell Acetate Sunglasses",
    description:
      "Timeless vintage-inspired oval frames crafted in warm tortoiseshell acetate with slim brushed gold temples.",
    niche: "Eyewear",
    brand: "Aestholic Atelier",
    price: 1299,
    original_price: 2499,
    category: "accessories",
    images: ["/images/demo-earbuds.jpg"],
    is_featured: false,
    is_trending: true,
  },
  {
    name: "Ivory & Champagne Silk Neckerchief",
    description:
      "Soft woven ivory silk scarf finished with a delicate champagne heritage border trim for classic styling.",
    niche: "Silk Scarves",
    brand: "Aestholic Atelier",
    price: 549,
    original_price: 1299,
    category: "accessories",
    images: ["/images/demo-kurta.jpg"],
    is_featured: true,
    is_trending: true,
  },
  {
    name: "Hand-Stitched Leather Card Wallet",
    description:
      "Slim vegetable-tanned sand leather bifold wallet with fine cream saddle stitching and an antique brass snap.",
    niche: "Small Leather Goods",
    brand: "Aestholic Atelier",
    price: 499,
    original_price: 999,
    category: "accessories",
    images: ["/images/demo-phonecase.jpg"],
    is_featured: false,
    is_trending: false,
  },
  {
    name: "Engraved Brass Pocket Mirror & Pouch",
    description:
      "Vintage oval brass compact mirror with botanical relief engraving, tucked inside a soft ivory raw-silk pouch.",
    niche: "Vanity Keepsakes",
    brand: "Aestholic Atelier",
    price: 899,
    original_price: 1799,
    category: "accessories",
    images: ["/images/demo-lamp.jpg"],
    is_featured: true,
    is_trending: false,
  },
];
