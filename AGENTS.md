# Project rules

- All data, auth, analytics, contact/listing requests, and compressed product images use **Firebase only** (`firebase-applet-config.json`, `firestore.rules`).
- Database name: `ai-studio-zedstorefront-4774aaff-2ea6-4e50-a2fa-1ff6c25b33ef` (always pass `firebaseConfig.firestoreDatabaseId` to `getFirestore`).
- Product photos are auto-compressed and stored in Firestore `product_images`, served via `/api/public/fb-image/<id>` with magic-byte validation and sandbox CSP headers.
- Admin access is enforced by `firestore.rules` requiring `request.auth.token.email_verified == true` and either the bootstrapped admin email (`sajan21072008@gmail.com`) or an existing `admins/{uid}` document.
- Contact/listing requests write directly to `contact_messages` (create-only for visitors; read/delete restricted to admins).
- Traffic stats write bounded current-day increments to `analytics_daily` (read/delete restricted to admins).
