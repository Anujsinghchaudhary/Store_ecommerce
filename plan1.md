# Fix All 17 Round-2 Audit Findings

Implement all 17 findings from the second-pass audit, with `app/page.tsx` (C1) restored as a marketplace-style homepage and the Footer newsletter (S5) marked "coming soon" instead of being wired to a real backend.

## Implementation order (by file dependency)

### 🚨 Critical

1. **`app/page.tsx`** (NEW) — Marketplace homepage:
   - Server component, fetches up to 8 active products via `createServerSupabaseClient` (with same lightweight column projection used in admin)
   - Hero section: `font-serif` headline, subheadline, `Browse Shop` CTA + secondary `View Collections` link, hero image from `HOMEPAGE_HERO_IMAGES.primary`
   - `<TrustBar />` row (existing component)
   - Category tiles grid using `<CategoryTile />` + the existing `CATEGORY_HERO_IMAGES` manifest (4–6 categories)
   - `<PromoStrip />` strip
   - "Featured" product grid: 4-column on desktop, 2 on mobile, using existing `<ProductCard />`
   - Reuses already-shipped components — no new deps
   - Includes proper `metadata` export for SEO

### 🔴 Security

2. **`app/order-confirmation/page.tsx`** (rewrite) + **`OrderConfirmationContent.tsx`** (refactor):
   - Convert page.tsx to server component that:
     - Reads `order_id` from `searchParams`
     - `requireAuth` via `createServerSupabaseClient`
     - Verifies the order belongs to the current user via `adminClient.from("orders").select("id").eq("id", orderId).eq("user_id", user.id).single()`
     - On mismatch: `notFound()`
   - `OrderConfirmationContent` becomes a presentational client component receiving the verified `orderId` as a prop

3. **`components/layout/Footer.tsx`** — newsletter "coming soon":
   - Change input to `disabled` with placeholder "Newsletter coming soon"
   - Remove submit handler, replace with copy: "Follow us on Instagram or Twitter for updates"
   - Removes the entire fake-success animation block (also fixes Q7)

4. **`app/shop/page.tsx`** — sanitize search:
   - Cap `searchParams.search` to 100 chars
   - Strip `%`, `_`, `\` wildcard characters before passing to ILIKE
   - Mirrors the pattern already used in `app/admin/products/page.tsx:53`

5. **`app/auth/login/LoginContent.tsx`** — OAuth redirectTo origin:
   - Use `process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin` instead of bare `window.location.origin`

### 🟠 Performance

6. **`components/layout/Header.tsx`** — RAF-throttled scroll:
   - Wrap `handleScroll` body in `requestAnimationFrame` with a `ticking` flag pattern
   - Also addresses Q9: replace `mounted` state with `useCart` hook for cart count

7. **`app/shop/page.tsx`** — replace `select("*")`:
   - Project the same `LIST_COLUMNS`-style subset used in admin (id, name, slug, category, price, compare_at_price, stock_quantity, images, tags, variants, is_active, created_at, updated_at)
   - Cast as `Product[]` (variants needed by ProductCard's `addItem`)

8. **`app/account/page.tsx`** — paginate orders:
   - Limit to `.limit(20)` orders
   - Defer "load more" UX as a follow-up; for now just cap to last 20

9. **`app/globals.css`** — drop duplicate font import:
   - Remove the entire `@import url(...)` line at the top
   - Inter and Playfair are already loaded via `next/font` in layout.tsx
   - JetBrains Mono is referenced in `tailwind.config.ts` but not actually used by any component (verified by grep) — drop it cleanly

### 🟡 Quality

10. **`app/product/[slug]/ProductDetailClient.tsx`** — use `useRouter`:
    - Import `useRouter` from `next/navigation`
    - Replace `window.location.href = "/checkout"` with `router.push("/checkout")`
    - Update the comment

11. **`lib/store/cart.ts`** — restore `"use client"` directive (Q8): add it back at top.

12. **`components/layout/Footer.tsx`** — covered in S5/step 3 (subscribe state removed entirely → no setTimeout leak).

13. **`components/layout/Header.tsx`** — covered in P5/step 6 (use `useCart` hook).

14. **`app/admin/products/AdminProductsClient.tsx`** — move `clearBusy` declaration up to right after the state hooks for readability.

### 🟢 Low

15. **`app/admin/products/ProductFormModal.tsx`** — split into sub-components:
    - Extract `BasicsSection`, `PricingSection`, `TagsSection`, `ImagesSection`, `VariantsSection`, `MetadataSection` into the same file (still single-file for now to keep imports simple)
    - Wrap each with `React.memo` so a keystroke in one section doesn't re-render the others
    - Sections receive their slice of state + setter via props

16. **`app/checkout/page.tsx`** — use `next/script`:
    - Replace `document.createElement("script")` with `<Script src="..." strategy="lazyOnload" onLoad={...} onError={...} />`
    - Mount the script conditionally based on `step === "payment"`

17. **`app/api/admin/products/route.ts`** — delete the dead `GET` handler (kept POST for create).

## Verification

- `npm run lint` → exit 0
- `npx tsc --noEmit` → exit 0
- Spot-check: navigate to `/`, `/shop`, `/order-confirmation?order_id=fake-uuid` (should 404), `/checkout` (Razorpay still loads via next/script)

## Non-goals

- No new database tables (S5 → "coming soon" instead of real backend)
- No restructure of the form-state shape in ProductFormModal beyond memoization (P4 from round 1 still deferred)
- No SEO additions (sitemap, robots.txt) — flag as a future task
