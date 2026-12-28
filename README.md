# Aestholic

Affiliate storefront showcasing handpicked 4+ star products from Amazon, Flipkart, and Meesho, powered exclusively by Firebase.

## Architecture
- **Frontend**: TanStack Start + React 19 + Vite + Tailwind CSS v4
- **Database & Auth**: Firebase Firestore (`firebase-applet-config.json` and `firestore.rules`) and Firebase Google Authentication
- **Product Images**: Auto-compressed and stored directly in Firestore (`product_images`), served through `/api/public/fb-image/<id>` with magic-byte validation and caching
- **Analytics & Requests**: Daily session/click counters in `analytics_daily` and visitor listing requests in `contact_messages`

## Pages
- **Shop (`/`)**: Hero intro, travelling showcase strip, search, category/platform/price filters, and product listing request form
- **Product (`/product/$productId`)**: Image gallery, price, description, related items, and direct affiliate Buy button
- **About (`/about`)**: Why buy from us, How we work, affiliate disclosure, and contact/request form
- **Sign in (`/auth`)**: Google sign-in via Firebase Authentication
- **Admin dashboard (`/admin`)**: Overview stats, Firebase storage meter, 7-day chart, Products, Categories, Travelling Strip settings, and Messages

## Development
```sh
npm install
npm run dev
```

## Security Rules
Firestore access rules live in `firestore.rules` (linted with `npx eslint firestore.rules`). All writes require a verified admin account (`sajan21072008@gmail.com` or an entry in `admins/{uid}`), except public anonymous creation of validated `contact_messages` and bounded current-day `analytics_daily` increments.
