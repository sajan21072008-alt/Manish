# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Client-supplied order price & total forgery | `firestore.rules`, `src/components/cart-drawer.tsx`, `src/hooks/use-cart.tsx` | 147, 89, 196 | Firestore `orders` create rules checked numeric range bounds only, so a crafted request could submit arbitrary item prices, mismatched totals, mismatched `item_count`, or nonexistent `product_id` values. | High | Fixed | Added `orderItemPriceMatchesCatalog()`, `allOrderItemPricesMatchCatalog()`, `expectedOrderCount()`, and `expectedOrderTotal()` in `firestore.rules` to verify every line item price against the live `products/{product_id}` document and exact totals (±0.01). Checkout now re-fetches live prices and auto-syncs cart price drift via `syncItemPrice()`. |
| Forged online payment status on order creation | `firestore.rules` | 544 | `orders` create rules allowed clients to submit non-empty `note`, `razorpay_order_id`, `razorpay_payment_id`, or `payment_method: 'razorpay'` / `payment_status: 'paid'` even though only Cash on Delivery is active. | High | Fixed | Locked `orders` creation strictly to `note == ''`, `payment_method == 'cod'`, `payment_status == 'cod_pending'`, empty Razorpay ID fields, and `status == 'pending'`. |
| Unbounded public product list scraping | `firestore.rules` | 269 | `match /products/{productId}` allowed `list` with no limit cap, letting unauthenticated callers dump unbounded documents in a single query. | Medium | Fixed | Restricted public product `list` queries to `request.query.limit != null && request.query.limit <= 200` (matching all app queries) and placed `isAdmin()` checks before schema checks on catalog/image writes. |
| Cart ID validation & React batched update bug | `src/hooks/use-cart.tsx` | 20, 122 | Stored/added cart items did not enforce safe document ID patterns, deduplication, or price ceilings, and `addItem` could return a stale `true` result when batched updates hit the cart limit. | Medium | Fixed | Added `SAFE_PRODUCT_ID_REGEX`, deduplication, price rounding/caps (`<= 99_999_999`), finite quantity guards, and `itemsRef` to return accurate success/limit feedback immediately. |
| Dead search parameters & debounced search race | `src/routes/shop.tsx`, `src/components/deal-marquee.tsx`, `src/routes/index.tsx` | — | Legacy `category`/`platform` keys were passed to `cleanSearch` and marquee `<Link>`, and home debounced search captured a stale `search` object. | Low | Fixed | Cleaned search params to valid `{ q, price }`, removed dead marquee `category` param, and switched home search navigation to a functional updater with complete hook dependencies. |
| Live admin order sync & legacy payment display | `src/routes/_authenticated/admin.tsx` | 110, 449, 511 | Admin Orders tab used a one-time fetch without a count badge, mislabeled legacy `razorpay` records, and needed safe handling when >100 orders exist. | Low | Fixed | Replaced one-time fetch with real-time `onSnapshot` (`orderBy("created_at", "desc"), limit(100)`) with cleanup and error reporting, added a live count badge on the Orders tab (falling back to server count invalidation at 100+), and displayed historical Razorpay orders as `Online (legacy)`. |
| Image proxy error cache & base64 alignment | `src/lib/firestore-images.server.ts` | — | Fetch failure `502` lacked `cache-control: no-store`, and base64 decoding did not reject unaligned payloads before `atob`. | Low | Fixed | Added `cache-control: no-store` on the `502` catch response and rejected `dataBase64.length % 4 !== 0` payloads prior to decoding. |
| Plaintext affiliate links allowed | `src/lib/catalog.ts`, `firestore.rules` | 219, 91 | `safeHref` and Firestore `products` rules accepted `http://` links even though the form asks for `https://`. | Medium | Fixed | Restricted both client URL validation and database rules to `https://` only, blocking unencrypted links and embedded credentials. |
| Under-reported image storage size | `firestore.rules` | 256 | `product_images` validated `sizeBytes` and `dataBase64.size()` independently, allowing mismatched metadata to under-report the 1 GB quota. | Medium | Fixed | Added bidirectional ratio bounds in `isValidProductImage()` tying `sizeBytes` directly to the encoded base64 payload length. |
| Arbitrary analytics date poisoning | `firestore.rules` | 432 | `analytics_daily` allowed creating or updating documents for any date from 2025 through 2099. | Medium | Fixed | Added `isRecentDateKey()` restricting analytics writes to within ±1 day of the server's UTC date (`request.time.date()`). |
| Dependency Audit (`bun audit`) | `package.json` | — | One dev/test-only transitive advisory reported (`parse5@7.3.0` via `jsdom`, `GHSA-wp8c-jm64-5g84`); not shipped in production browser bundles. | Low | Needs Follow-Up | Track future upgrades of `jsdom` / test tooling when updating dev dependencies. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & API Keys | `src/lib/firebase.ts`, `src/server.ts` | No private secrets, payment keys, or service account credentials exist in client or server source code. |
| Access Control (Admin) | `firestore.rules`, `src/routes/_authenticated/admin.tsx` | Database rules enforce `request.auth.token.email_verified == true` and allow only the verified bootstrapped admin email (`sajan21072008@gmail.com`) or an existing `admins/{uid}` record to manage products, categories, settings, images, orders, messages, and analytics. |
| Order Integrity | `firestore.rules`, `src/components/cart-drawer.tsx` | Every customer order requires verified authentication, matching `user_id`/`customer_email`/`customer_phone`, Cash on Delivery only (`cod`/`cod_pending`/`pending`), live catalog price verification (max 10 items, 1 `get()` per item), and exact computed counts/totals. |
| Global Default Deny | `firestore.rules` | Catch-all `match /{document=**} { allow read, write: if false; }` blocks all undeclared collections and paths. |
| Image Upload Integrity | `src/lib/firestore-images.ts`, `src/lib/firestore-images.server.ts` | Validates raster magic bytes on both client compression and server delivery, restricts MIME types to WebP/JPEG/PNG, enforces strict aligned base64 decoding, size caps, `nosniff`, `same-origin`, and sandbox CSP headers. |
| Safe Link & Image Rendering | `src/components/buy-button.tsx`, `src/components/product-card.tsx`, `src/components/deal-marquee.tsx` | All external links pass through HTTPS-only `safeHref()` with `rel="sponsored nofollow noopener noreferrer"`, and all image sources pass through `safeImageUrl()`. |
| Output Rendering | `src/routes/*`, `src/components/*` | Uses React JSX text escaping across all user-supplied product, order, category, and message content; no raw HTML sinks consume untrusted input. |
| Security Headers | `src/server.ts` | Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP: same-origin-allow-popups`, `HSTS`, `X-Permitted-Cross-Domain-Policies`, `X-DNS-Prefetch-Control`, and `Content-Security-Policy` directives. |

## PoC Verification

### Order Price & Total Forgery via Direct Firestore Write
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Side Price Tampering |
| Impact | High |
| Affected File | `firestore.rules:147`, `firestore.rules:550` |
| Test Scenario | Signed-in verified user writes an order with `items: [{ product_id: "real-id", name: "Item", price: 1, qty: 1 }]`, `total_amount: 1` for a product priced at `1499` |

#### How It Was Fixed
Added `orderItemPriceMatchesCatalog()`, `allOrderItemPricesMatchCatalog()`, `expectedOrderCount()`, and `expectedOrderTotal()` checks directly inside `match /orders/{orderId}` `allow create`, alongside live catalog re-fetching in `cart-drawer.tsx`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Tampered order arrives at `match /orders/{orderId}` `create` | Enters schema & integrity checks |
| 2 | `get(/databases/.../products/real-id).data.price == 1` evaluates `1499 == 1` -> `false` | Rule denies write |
| 3 | Crafted order is rejected server-side before saving | **Handled Safely** |

#### Conclusion
**Fix Verified** - Customers cannot alter unit prices, item counts, totals, or reference fake product IDs when placing orders.

### Forged Online/Paid Payment Status on Order Creation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Payment State Tampering |
| Impact | High |
| Affected File | `firestore.rules:544` |
| Test Scenario | Signed-in user submits `payment_method: "razorpay"`, `payment_status: "paid"`, `razorpay_payment_id: "pay_fake12345"` |

#### How It Was Fixed
Pinned order creation rules to Cash on Delivery only (`payment_method == 'cod'`, `payment_status == 'cod_pending'`, empty Razorpay fields, `note == ''`, and `status == 'pending'`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Order write includes `payment_method: "razorpay"` or `payment_status: "paid"` | Enters `allow create` rule |
| 2 | `incoming().payment_method == 'cod'` and `incoming().payment_status == 'cod_pending'` return `false` | Rule denies write |
| 3 | Forged paid order is blocked before reaching the Admin Dashboard | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only admins can update order or payment status after creation.

### Unbounded Public Product Collection Scraping
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unbounded Collection Query |
| Impact | Medium |
| Affected File | `firestore.rules:269` |
| Test Scenario | Unauthenticated caller issues `getDocs(collection(db, "products"))` with no `limit` or `limit(1000)` |

#### How It Was Fixed
Required `request.query.limit != null && request.query.limit <= 200` on `match /products/{productId}` `allow list`. All storefront and admin product queries specify `limit <= 200`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unbounded `products` list query arrives | Evaluated by `allow list` |
| 2 | `request.query.limit != null && request.query.limit <= 200` evaluates to `false` | Query rejected |
| 3 | Only bounded page queries (`<= 200`) succeed | **Handled Safely** |

#### Conclusion
**Fix Verified** - Prevents unbounded single-request scraping of the product catalog.

### Invalid Product ID Injection into Saved Cart
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Local Storage Data |
| Impact | Medium |
| Affected File | `src/hooks/use-cart.tsx:20`, `src/hooks/use-cart.tsx:52` |
| Test Scenario | Tampered `localStorage` entry `{ id: "../admins/abc", name: "X", price: 1e12, qty: 999 }` |

#### How It Was Fixed
`sanitizeStoredCart()` validates `SAFE_PRODUCT_ID_REGEX`, deduplicates IDs, caps prices (`<= 99_999_999`), clamps quantities (`1..MAX_CART_ITEM_QTY`), and validates image URLs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | App hydrates cart from `localStorage` | Runs `sanitizeStoredCart()` |
| 2 | `"../admins/abc"` fails `/^[a-zA-Z0-9_-]{1,128}$/` and `1e12 > 99_999_999` | Entry dropped |
| 3 | Cart ignores malformed entries and only renders valid catalog picks | **Handled Safely** |

#### Conclusion
**Fix Verified** - Malformed or path-traversal IDs cannot enter cart state or checkout queries.

### Plaintext `http://` Affiliate Link Submission
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unencrypted External Link Allowed |
| Impact | Medium |
| Affected File | `src/lib/catalog.ts:212`, `firestore.rules:91` |
| Test Scenario | `http://www.amazon.in/dp/B0EXAMPLE` |

#### How It Was Fixed
Restricted `safeHref()` and the Firestore `isValidProduct()` rule to accept only `https://` URLs with no embedded credentials or markup characters.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `http://www.amazon.in/dp/B0EXAMPLE` enters `safeHref()` or a Firestore `products` write | Input reaches URL check |
| 2 | `parsed.protocol !== "https:"` at `src/lib/catalog.ts:218` and `^https://` regex at `firestore.rules:91` evaluate to false | Link rejected |
| 3 | Form shows validation error, Buy button stays disabled, and Firestore denies write | **Handled Safely** |

#### Conclusion
**Fix Verified** - Plaintext `http://` links can no longer be saved to `products` or rendered as clickable affiliate buttons.

### Forged `sizeBytes` Quota Bypass on Image Upload
#### Summary
| Field | Value |
|---|---|
| Issue Type | Storage Quota Metadata Forgery |
| Impact | Medium |
| Affected File | `firestore.rules:256` |
| Test Scenario | Creating a `product_images` document with a 700,000-character `dataBase64` string and `sizeBytes: 1` |

#### How It Was Fixed
Added bidirectional math bounds in `isValidProductImage()` tying `sizeBytes` to the base64 length (`sizeBytes * 4 <= dataBase64.size() * 3 + 4` and `dataBase64.size() * 3 <= sizeBytes * 4 + 12`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Direct Firestore client submits 700 KB `dataBase64` with `sizeBytes: 1` | Enters `match /product_images/{imageId}` create rule |
| 2 | `data.dataBase64.size() * 3 <= data.sizeBytes * 4 + 12` (`2100000 <= 16`) fails | Schema check returns false |
| 3 | Firestore rejects the write before storage | **Handled Safely** |

#### Conclusion
**Fix Verified** - Stored image metadata cannot materially under-report image payload size.

### Future/Past Date Poisoning in Daily Analytics
#### Summary
| Field | Value |
|---|---|
| Issue Type | Out-of-Window Analytics Write |
| Impact | Medium |
| Affected File | `firestore.rules:432` |
| Test Scenario | Unauthenticated write to `analytics_daily/2099-12-31` with `{ date: "2099-12-31", visits: 1, clicks: 0 }` |

#### How It Was Fixed
Added `isRecentDateKey()` requiring the document date key to fall within ±1 day of `request.time.date()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request writes to `analytics_daily/2099-12-31` | Enters `match /analytics_daily/{dateKey}` create rule |
| 2 | `isRecentDateKey("2099-12-31")` compares parsed date against `request.time.date() + duration.value(1, 'd')` | Returns false |
| 3 | Firestore denies the write | **Handled Safely** |

#### Conclusion
**Fix Verified** - Anonymous traffic counters can only be recorded for the current UTC day (±1 day clock window).

### Oversized or Non-Image Upstream Payload on Image Proxy
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unbounded Proxy Response & Cached Error |
| Impact | Low |
| Affected File | `src/lib/firestore-images.server.ts` |
| Test Scenario | `GET /api/public/fb-image/short` or upstream response with `content-length: 5000000` |

#### How It Was Fixed
Added `content-length` upper-bound check before JSON parsing, `cache-control: no-store` on all error responses (including fetch catch `502`), aligned base64 validation (`length % 4 === 0`), and `content-security-policy: default-src 'none'; sandbox` on served image bytes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Invalid ID arrives at `/api/public/fb-image/short` | Fails `SAFE_IMAGE_ID_REGEX` check -> `404` |
| 2 | Upstream returns `content-length > 2_000_000` or malformed base64 | Rejected before decoding -> `502` with `cache-control: no-store` |
| 3 | Valid image bytes return with `nosniff`, `same-origin`, and sandbox CSP | **Handled Safely** |

#### Conclusion
**Fix Verified** - Invalid IDs, oversized upstream responses, and error states are rejected safely without caching bad responses.
