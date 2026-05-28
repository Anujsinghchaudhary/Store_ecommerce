# Implementation Plan: Round-2 Audit Fixes

Convert the feature design into a series of prompts for a code-generation LLM that will implement each step with incremental progress. Make sure that each prompt builds on the previous prompts, and ends with wiring things together. There should be no hanging or orphaned code that isn't integrated into a previous step. Focus ONLY on tasks that involve writing, modifying, or testing code.

## Overview

This plan executes the 17 audit findings in the file-dependency order laid out in `plan1.md`. Each top-level task targets one file (or a small co-changed pair) so it can be dispatched independently to a spec-task-execution subagent. Test sub-tasks marked with `*` are optional and may be skipped for a faster MVP. Property-based test sub-tasks exist only for the four findings with universally-quantified behavior (S1 ownership, S3 sanitization, S5 OAuth origin, P1 RAF throttle); all other test sub-tasks are example/unit tests.

The implementation language is **TypeScript** throughout (matching the existing Next.js 14 / React 18 codebase). Property tests use **fast-check** as recommended in design.md (added as an optional dev dependency only if property-test sub-tasks are taken).

## Task Dependency Graph

Most tasks touch disjoint files and can be parallelized. The graph below captures the only real cross-file ordering: Task 11 (`lib/store/cart.ts` `"use client"` directive) should land before Task 6 (`Header` switches to `useCart`) so the imported hook is bundled correctly. Everything else can flow in plan1.md's narrative order. Checkpoints (Tasks 8 and 16) gate progress.

```json
{
  "waves": [
    {
      "id": "wave-1",
      "description": "Pre-requisite directive on the cart store so Header can import useCart safely.",
      "tasks": ["11"]
    },
    {
      "id": "wave-2",
      "description": "Critical, security, and performance fixes — independent files, parallel-safe.",
      "tasks": ["1", "2", "3", "4", "5", "6", "7"]
    },
    {
      "id": "wave-3",
      "description": "Mid-feature checkpoint after security and performance work lands.",
      "tasks": ["8"]
    },
    {
      "id": "wave-4",
      "description": "Quality and low-priority cleanups — independent files, parallel-safe.",
      "tasks": ["9", "10", "12", "13", "14", "15"]
    },
    {
      "id": "wave-5",
      "description": "Final lint + typecheck checkpoint.",
      "tasks": ["16"]
    }
  ]
}
```

```mermaid
graph TD
    T1[Task 1: app/page.tsx homepage]
    T2[Task 2: order-confirmation S1]
    T3[Task 3: Footer S5+Q7]
    T4[Task 4: Shop S3+P2]
    T5[Task 5: Login S6]
    T11[Task 11: cart.ts use client Q8]
    T6[Task 6: Header P1+Q9]
    T7[Task 7: Account P3]
    T8[Task 8: Checkpoint]

    T9[Task 9: Font cleanup P4]
    T10[Task 10: ProductDetailClient Q6]
    T12[Task 12: AdminProductsClient Q5]
    T13[Task 13: ProductFormModal L1]
    T14[Task 14: Checkout next/script L2]
    T15[Task 15: Admin products GET L3]
    T16[Task 16: Final checkpoint]

    T11 --> T6

    T1 --> T8
    T2 --> T8
    T3 --> T8
    T4 --> T8
    T5 --> T8
    T6 --> T8
    T7 --> T8

    T8 --> T9
    T8 --> T10
    T8 --> T12
    T8 --> T13
    T8 --> T14
    T8 --> T15

    T9 --> T16
    T10 --> T16
    T11 --> T16
    T12 --> T16
    T13 --> T16
    T14 --> T16
    T15 --> T16
```

## Tasks

- [x] 1. Rebuild marketplace homepage at `app/page.tsx` (C1)
  - [x] 1.1 Implement homepage server component
    - Replace `app/page.tsx` with a server component that calls `createServerSupabaseClient()` and fetches up to 8 active products via `.select(FEATURED_COLUMNS).eq("is_active", true).order("created_at", { ascending: false }).limit(8)`
    - Define `FEATURED_COLUMNS = "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at"` at module scope
    - Tolerate query failure: if `data` is null or `error` is set, fall through with an empty `Product[]` so the page never throws
    - Render `<PromoStrip />`, hero (font-serif headline, "Browse Shop" CTA + "View Collections" link, hero image from `HOMEPAGE_HERO_IMAGES.primary`), `<TrustBar />`, 4–6 `<CategoryTile />` from `CATEGORY_HERO_IMAGES`, featured grid of `<ProductCard />` (4-col desktop / 2-col mobile), and a closing CTA band
    - Conditionally render the featured grid only when the products array is non-empty
    - Export a `metadata: Metadata` value (from `next`) with non-empty `title` and `description`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 7.2_
  - [ ]* 1.2 Write example tests for homepage server component
    - Test that `metadata.title` and `metadata.description` are non-empty strings
    - Test that the page renders without throwing when the products query returns `{ data: null, error: <err> }` (mock the supabase client)
    - Test that `.select()` is called with `FEATURED_COLUMNS` and that the projection contains neither `description` nor `metadata`
    - _Requirements: 1.1, 1.2, 1.4, 7.2_

- [x] 2. Lock down order confirmation in `app/order-confirmation/page.tsx` and refactor `OrderConfirmationContent.tsx` (S1)
  - [x] 2.1 Convert `OrderConfirmationContent` to a presentational client component
    - Update `app/order-confirmation/OrderConfirmationContent.tsx` to accept `{ orderId: string }` as its only prop
    - Remove any `useEffect` / `supabase.auth.getUser()` / order fetch logic that previously lived in this client component
    - Keep `"use client"` directive at the top; render the success view using the passed `orderId`
    - _Requirements: 2.3_
  - [x] 2.2 Rewrite `app/order-confirmation/page.tsx` as a server component with ownership check
    - Define `UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i` at module scope
    - Read `searchParams.order_id`; if missing or non-UUID → `notFound()`
    - Resolve user via `createServerSupabaseClient().auth.getUser()`; if no user → `redirect('/auth/login?redirect=/order-confirmation?order_id=<orderId>')`
    - Run `supabase.from("orders").select("id, user_id").eq("id", orderId).eq("user_id", user.id).maybeSingle()`; on error or null → `notFound()`
    - On success render `<OrderConfirmationContent orderId={order.id} />`
    - Mirror the algorithm shown in design.md "Order ownership verification (S1)"
    - _Requirements: 2.1, 2.2, 2.3_
  - [ ]* 2.3 Write property test for order ownership lookup
    - **Property 1: Order confirmation requires authenticated ownership**
    - **Validates: Requirements 2.1, 2.2, 2.3**
    - Use fast-check to generate `(table: Map<orderId, userId>, requestedOrderId, viewerUserId)` tuples
    - Mock the supabase client so `from("orders").select(...).eq(...).eq(...).maybeSingle()` consults the table
    - Assert: page renders `<OrderConfirmationContent />` iff `table.has(requestedOrderId) && table.get(requestedOrderId) === viewerUserId`; otherwise `notFound()` was invoked
  - [ ]* 2.4 Write example tests for the UUID guard and unauthenticated redirect
    - Test `notFound()` is called for empty/undefined/non-UUID order_id values (covers 2.1)
    - Test `redirect()` is called with the expected `/auth/login?redirect=...` URL when `auth.getUser()` returns no user (covers 2.2)
    - _Requirements: 2.1, 2.2_

- [x] 3. Rewrite footer newsletter as "coming soon" in `components/layout/Footer.tsx` (S5 + Q7)
  - [x] 3.1 Strip subscribe state and update copy
    - Remove `useState`, `useEffect`, `setTimeout`, and the entire submitted/success branch related to newsletter signup
    - If after stripping no other client-only APIs remain, also remove the `"use client"` directive so the file is server-renderable
    - Render the newsletter `<input type="email" disabled placeholder="Newsletter coming soon…" aria-label="Newsletter signup (coming soon)" />` with a visible "Soon" pill
    - Replace marketing copy with: "Newsletter coming soon. Follow us on Instagram or Twitter for the latest drops and offers."
    - _Requirements: 3.1, 3.2, 12.1_
  - [ ]* 3.2 Write example tests for footer copy and disabled input
    - Render `<Footer />`, query the email input, assert `disabled === true` and placeholder contains "coming soon" (case-insensitive)
    - Assert rendered text contains both "Instagram" and "Twitter"
    - Static check: read `components/layout/Footer.tsx` and assert it does not import `useState`/`useEffect` and does not contain `setTimeout(`
    - _Requirements: 3.1, 3.2, 12.1_

- [x] 4. Sanitize search and project columns in `app/shop/page.tsx` (S3 + P2)
  - [x] 4.1 Add `sanitizeSearch` helper and apply it to the ILIKE clause
    - Add module-level `const MAX_SEARCH_LEN = 100;`
    - Add `function sanitizeSearch(raw: string | undefined): string | null` that returns `null` for falsy/all-whitespace input, strips `%`, `_`, `\` via `replace(/[%_\\]/g, "")`, trims, and slices to `MAX_SEARCH_LEN`
    - Replace any direct use of `searchParams.search` with the sanitized value; only call `query.ilike("name", \`%${search}%\`)` when sanitized search is non-null
    - _Requirements: 4.1, 4.2_
  - [x] 4.2 Replace `select("*")` with `SHOP_COLUMNS` projection
    - Define `const SHOP_COLUMNS = "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at";`
    - Replace `select("*")` with `select(SHOP_COLUMNS)`
    - Cast result as `Product[]` so downstream `<ProductCard />` continues to receive `variants`
    - _Requirements: 7.1_
  - [ ]* 4.3 Write property test for `sanitizeSearch`
    - **Property 2: Search sanitization removes ILIKE wildcards and bounds length**
    - **Validates: Requirements 4.1, 4.2**
    - Use fast-check `fc.string()` to generate arbitrary input strings
    - Assert: `sanitizeSearch(raw) === null || (sanitizeSearch(raw)!.length <= 100 && !/[%_\\]/.test(sanitizeSearch(raw)!))`
    - Run with at least 100 iterations
  - [ ]* 4.4 Write example tests for column projection and integration
    - Mock the supabase chain and assert `.select()` was called with `SHOP_COLUMNS` (not `"*"`); assert the projection string contains neither `description` nor `metadata`
    - Test that calling the page with `searchParams = { search: "%" }` skips the `.ilike` clause
    - _Requirements: 4.1, 7.1_

- [x] 5. Anchor OAuth redirect origin in `app/auth/login/LoginContent.tsx` (S6)
  - [x] 5.1 Compute origin from `NEXT_PUBLIC_APP_URL` with `window.location.origin` fallback
    - Replace `redirectTo: \`${window.location.origin}/auth/callback...\`` with:
      ```typescript
      const origin =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
        window.location.origin;
      ```
    - Use `${origin}/auth/callback?redirect=${encodeURIComponent(redirect)}` as the `redirectTo` for `signInWithOAuth({ provider: "google", ... })`
    - _Requirements: 5.1, 5.2_
  - [ ]* 5.2 Write property test for OAuth origin selection
    - **Property 3: OAuth redirect origin matches configured app URL when set**
    - **Validates: Requirements 5.1, 5.2**
    - Use fast-check to generate origin strings (with/without trailing slash; valid URL shapes)
    - Set `process.env.NEXT_PUBLIC_APP_URL` to the generated value, invoke the OAuth handler, parse the captured `redirectTo`, assert the origin equals the env value with one trailing slash stripped
    - Add a single example for the unset/empty case asserting fallback to `window.location.origin` (jsdom default)

- [x] 6. RAF-throttle scroll and switch to `useCart` in `components/layout/Header.tsx` (P1 + Q9)
  - [x] 6.1 Replace per-event scroll handler with RAF + queued flag pattern
    - In the `useEffect` that registers the scroll listener, declare local `let rafId = 0; let queued = false;`
    - Define `tick = () => { queued = false; setIsScrolled(window.scrollY > 20); }` and `handleScroll = () => { if (queued) return; queued = true; rafId = window.requestAnimationFrame(tick); }`
    - Register listener with `{ passive: true }`; call `handleScroll()` once to capture initial position
    - Cleanup: `removeEventListener("scroll", handleScroll)` and `cancelAnimationFrame(rafId)` if non-zero
    - _Requirements: 6.1, 6.2_
  - [x] 6.2 Source cart count from `useCart` hook
    - Remove the `mounted` boolean and its `useEffect(() => setMounted(true), [])` workaround used to gate the cart-count render
    - Replace with `const { itemCount } = useCart();` from `@/lib/hooks/useCart`
    - Render the badge unconditionally based on `itemCount > 0`
    - _Requirements: 13.1_
  - [ ]* 6.3 Write property test for RAF-throttled scroll
    - **Property 4: Scroll handler invokes state setter at most once per animation frame**
    - **Validates: Requirements 6.1, 6.2**
    - Use fast-check to generate the count of synthetic scroll events fired between two manually-flushed `requestAnimationFrame` cycles
    - Mock `window.requestAnimationFrame` to a controllable scheduler; count the `setIsScrolled` invocations after each manual flush
    - Assert: invocation count per frame ≤ 1 for any input event count
  - [ ]* 6.4 Write example tests for cleanup and `useCart` integration
    - Render `<Header />`, fire scroll, unmount, assert `cancelAnimationFrame` was called and the scroll listener was removed
    - Static check the file source: assert `useCart` is imported and that no `useState<boolean>` named `mounted` exists
    - _Requirements: 6.2, 13.1_

- [x] 7. Cap orders fetch to 20 in `app/account/page.tsx` (P3)
  - [x] 7.1 Append `.limit(20)` to the orders query
    - Append `.limit(20)` to the orders query so the prop passed to `<AccountClient />` has length ≤ 20
    - Add a single-line comment noting that "load more" pagination is a deferred follow-up
    - _Requirements: 8.1_
  - [ ]* 7.2 Write example test for orders cap
    - Mock supabase to return 25 orders; render the page; assert the `orders` prop passed to `<AccountClient />` has length 20
    - Static check: assert source contains `.limit(20)` in the orders query
    - _Requirements: 8.1_

- [x] 8. Checkpoint — verify security and performance fixes
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Drop duplicate font import and unused next/font loader (P4)
  - [x] 9.1 Remove `@import url(...)` from `app/globals.css`
    - Delete the top-of-file `@import url(...)` line that loads remote fonts (Inter / Playfair are already loaded via `next/font` in `app/layout.tsx`)
    - Verify no other CSS rule references the removed font name
    - _Requirements: 9.1_
  - [x] 9.2 Remove unused `JetBrains_Mono` loader from `app/layout.tsx`
    - Run `grep_search` for `font-mono` and the `JetBrains_Mono` CSS variable across `app/` and `components/` to confirm zero references
    - Delete the `JetBrains_Mono` import and variable wiring from `app/layout.tsx`
    - Leave Tailwind config's `font-family.mono` declaration as-is (system stack is the fallback)
    - _Requirements: 9.2_
  - [ ]* 9.3 Write static check for font cleanup
    - Read `app/globals.css` and assert no line matches `/^@import\s+url\(/`
    - Read `app/layout.tsx` and assert the set of `next/font/google` imports does not include `JetBrains_Mono`
    - _Requirements: 9.1, 9.2_

- [x] 10. Use `useRouter` for Buy Now in `app/product/[slug]/ProductDetailClient.tsx` (Q6)
  - [x] 10.1 Replace `window.location.href` with `router.push`
    - Import `useRouter` from `next/navigation`
    - Inside the component, call `const router = useRouter();`
    - Replace `window.location.href = "/checkout"` in the buy-now handler with `router.push("/checkout")`
    - Update any stale comment referencing the previous mechanism
    - _Requirements: 10.1_
  - [ ]* 10.2 Write example test for `router.push` invocation
    - Mock `next/navigation`'s `useRouter`; render `<ProductDetailClient />`, click Buy Now, assert `router.push` was called with `"/checkout"` and `window.location.href` was not assigned
    - _Requirements: 10.1_

- [x] 11. Add `"use client"` directive to `lib/store/cart.ts` (Q8)
  - [x] 11.1 Restore directive at top of file
    - Ensure `"use client";` is the first non-blank, non-comment line of `lib/store/cart.ts`
    - Make no other behavioral changes
    - _Requirements: 11.1_
  - [ ]* 11.2 Write static check for directive presence
    - Read `lib/store/cart.ts`, parse with regex, assert the first non-blank/non-comment line is exactly `"use client";`
    - _Requirements: 11.1_

- [x] 12. Reorder `clearBusy` declaration in `app/admin/products/AdminProductsClient.tsx` (Q5)
  - [x] 12.1 Move `clearBusy` adjacent to `busyRow` state
    - Move the `clearBusy(id: string)` declaration to immediately follow the `busyRow` and `localActive` `useState` hooks and to precede the first `handle*` async row handler
    - Pure refactor — no behavior change; verify the function body and signature are unchanged
    - _Requirements: 14.1_
  - [ ]* 12.2 Write static order check
    - Read `app/admin/products/AdminProductsClient.tsx`, find line indices of (a) `useState` for `busyRow`, (b) `clearBusy` declaration, (c) the first `handle` async row handler
    - Assert `busyRowLine < clearBusyLine < handleLine`
    - _Requirements: 14.1_

- [x] 13. Split and memoize sections in `app/admin/products/ProductFormModal.tsx` (L1)
  - [x] 13.1 Extract memoized section components inside the same file
    - Inside `ProductFormModal.tsx`, define `BasicsSection`, `PricingSection`, `TagsSection`, `ImagesSection`, `VariantsSection`, `MetadataSection` as local components, each wrapped with `React.memo(function NameSection(props) { ... })`
    - Each section receives only the slice of `FormState` it edits plus stable setter callbacks (memoize setters with `useCallback` in the parent)
    - Keep `ProductFormModal`'s external props (`mode`, `isOpen`, `initial`, `categories`, `onClose`, `onSaved`) and submit handler unchanged
    - Replace inline section JSX in the parent with `<BasicsSection {...basicsProps} />` etc.
    - _Requirements: 15.1, 15.2_
  - [ ]* 13.2 Write render-counter tests for each section
    - For each of the six sections, mount `<ProductFormModal />` with a counter wrapper, simulate a setter call for an unrelated section's slice, assert the unrelated section's render count did not increase
    - Static check: assert source contains `const BasicsSection = React.memo(` (and analogous for the other five sections)
    - _Requirements: 15.1, 15.2_

- [x] 14. Load Razorpay via `next/script` in `app/checkout/page.tsx` (L2)
  - [x] 14.1 Replace manual script injection with `<Script>` element
    - Import `Script` from `next/script`
    - Render the loader conditionally on `step === "payment"`:
      ```tsx
      {step === "payment" && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
          onLoad={() => setRazorpayReady(true)}
          onError={() => {
            setPaymentError("Failed to load payment gateway. Please try again.");
            setIsProcessing(false);
          }}
        />
      )}
      ```
    - Add a `razorpayReady` state and use it in `handlePayment` together with the existing `window.Razorpay` short-circuit so re-clicks do not double-load
    - Remove the entire `document.createElement("script")` / `appendChild` / `script.onload` / `script.onerror` block from `handlePayment`
    - _Requirements: 16.1, 16.2_
  - [ ]* 14.2 Write example tests for conditional script mount
    - Render `<CheckoutPage />` with `step="address"` (or its initial step), assert no `<script>` for `checkout.razorpay.com` is in the DOM
    - Re-render with `step="payment"`, assert the next/script element is present with `strategy="lazyOnload"`
    - Static check: assert source does not contain `document.createElement("script")` near the Razorpay URL
    - _Requirements: 16.1, 16.2_

- [x] 15. Delete dead `GET` handler in `app/api/admin/products/route.ts` (L3)
  - [x] 15.1 Remove `GET` export
    - Run `grep_search` for `from "@/app/api/admin/products/route"` and `import.*api/admin/products/route` to confirm nothing imports the `GET` handler
    - Delete the entire `export async function GET(...) { ... }` block
    - Leave `POST` (create) and any helpers it uses untouched
    - _Requirements: 17.1_
  - [ ]* 15.2 Write static check for module shape
    - Import the route module in a test, assert `typeof module.GET === "undefined"` and `typeof module.POST === "function"`
    - _Requirements: 17.1_

- [x] 16. Final checkpoint — full lint and type-check pass
  - Run `npm run lint` and assert exit code 0
  - Run `npx tsc --noEmit` and assert exit code 0
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests exist only for the four findings with universally-quantified behavior (S1 ownership, S3 sanitization, S5 OAuth origin, P1 RAF throttle); other test sub-tasks are example/unit tests since the remaining findings are structural / file-scoped refactors with no meaningful input variation
- File-dependency order from `plan1.md` is preserved: Footer (Task 3) lands before Header changes (Task 6) because S5/Q7 collapse the same file, and shop sanitization+projection (Task 4) is grouped because both touch `app/shop/page.tsx`
- Optional dev dependency `fast-check` is needed only if any property-test sub-task (2.3, 4.3, 5.2, 6.3) is taken
