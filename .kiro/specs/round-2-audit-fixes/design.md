# Design Document: Round-2 Audit Fixes

## Overview

This feature implements all 17 findings from the second-pass audit of the Grablt storefront — a Next.js 14 / React 18 / TypeScript / Supabase / Tailwind project. The work spans one critical homepage rebuild, four security fixes, four performance fixes, five quality fixes, and three low-priority cleanups. Every change targets an existing file in the `app/`, `components/`, or `lib/` trees; no new infrastructure, dependencies, or database tables are introduced.

The implementation order is dictated by file-level dependencies: e.g., the Footer rewrite (S5) collapses the fake-success state machine that Q7 also flagged, so doing them together avoids touching the same file twice. Newly added column projections in `app/shop/page.tsx` (P2) mirror the pattern already proven in `app/admin/products/page.tsx`, so we re-use that constant style.

The work is intentionally narrow: no new SEO infrastructure (sitemap, robots.txt), no real newsletter backend (replaced with "coming soon" copy), and no further restructure of `ProductFormModal` form-state shape beyond memoization.

## Architecture

### File-touch map

```mermaid
graph TD
    subgraph Critical
        C1[app/page.tsx<br/>marketplace homepage]
    end

    subgraph Security
        S1[app/order-confirmation/page.tsx<br/>+ OrderConfirmationContent.tsx]
        S2[components/layout/Footer.tsx]
        S3[app/shop/page.tsx]
        S4[app/auth/login/LoginContent.tsx]
    end

    subgraph Performance
        P1[components/layout/Header.tsx]
        P2[app/shop/page.tsx]
        P3[app/account/page.tsx]
        P4[app/globals.css + app/layout.tsx]
    end

    subgraph Quality
        Q1[app/product/-slug-/ProductDetailClient.tsx]
        Q2[lib/store/cart.ts]
        Q3[components/layout/Footer.tsx]
        Q4[components/layout/Header.tsx]
        Q5[app/admin/products/AdminProductsClient.tsx]
    end

    subgraph Low
        L1[app/admin/products/ProductFormModal.tsx]
        L2[app/checkout/page.tsx]
        L3[app/api/admin/products/route.ts]
    end

    S2 -.shares file.-> Q3
    P1 -.shares file.-> Q4
    P2 -.shares file.-> S3
```

### Cross-cutting principles

- **No new dependencies.** Every fix uses code that already ships (`next/script`, `next/font`, `useRouter`, `React.memo`, etc.).
- **Match existing idioms.** New column projections re-use the `LIST_COLUMNS` pattern from `app/admin/products/page.tsx`; new search sanitization mirrors the same file's helper.
- **Preserve UX.** "Coming soon" newsletter and SSR'd order confirmation should not regress the visible flow.

## Components and Interfaces

### C1: Homepage (`app/page.tsx`)

**Purpose**: Replace whatever placeholder/legacy homepage exists with a marketplace-style landing page that fetches up to 8 active products and reuses the already-shipped marketplace components.

**Interface (server component signature)**:
```typescript
import type { Metadata } from "next";
import type { Product } from "@/lib/types";

export const metadata: Metadata; // SEO title + description

export default async function HomePage(): Promise<JSX.Element>;
```

**Responsibilities**:
- Create a `createServerSupabaseClient()` and fetch up to 8 active products with a column-projected `select(FEATURED_COLUMNS)` (mirroring the admin pattern).
- Render: `<PromoStrip />`, hero (font-serif headline, two CTAs, hero image grid), `<TrustBar />`, category tile grid (`<CategoryTile />` × 4–6), featured product grid (`<ProductCard />` × 4-col desktop / 2-col mobile), closing CTA band.
- Tolerate query failure: fall back to an empty `Product[]` and skip the featured section so the page never crashes.

**Constants used**:
- `FEATURED_COLUMNS` — `"id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at"`
- `HOMEPAGE_HERO_IMAGES` and `CATEGORY_HERO_IMAGES` from `@/lib/marketplace/images`.

### S1: Order confirmation (`app/order-confirmation/page.tsx` + `OrderConfirmationContent.tsx`)

**Purpose**: Prevent unauthenticated or wrong-user access to an order confirmation by enforcing ownership at the server boundary.

**Interface**:
```typescript
// app/order-confirmation/page.tsx — server component
export default async function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: { order_id?: string };
}): Promise<JSX.Element>;

// app/order-confirmation/OrderConfirmationContent.tsx — presentational client component
interface OrderConfirmationContentProps {
  orderId: string;
}

export default function OrderConfirmationContent(
  props: OrderConfirmationContentProps,
): JSX.Element;
```

**Responsibilities**:
- Read `order_id` from `searchParams`; reject with `notFound()` if missing or not a UUID.
- Resolve the current user via `createServerSupabaseClient()`. If anonymous → `redirect('/auth/login?redirect=/order-confirmation?order_id=...')`.
- Verify the order belongs to the user via a defensive `select("id, user_id").eq("id", orderId).eq("user_id", user.id).maybeSingle()`. On miss or error → `notFound()`.
- `OrderConfirmationContent` becomes a pure client component receiving the verified `orderId` as a prop, with no auth or fetch logic of its own.

### S2 / Q3: Footer newsletter (`components/layout/Footer.tsx`)

**Purpose**: Replace the fake "subscribe" success animation (which had no real backend and leaked a `setTimeout`) with honest "coming soon" copy.

**Responsibilities**:
- Remove `useState`, `useEffect`, and the entire submitted/success branch. The component becomes server-renderable.
- Render a `<input type="email" disabled placeholder="Coming soon…" />` with `aria-label="Newsletter signup (coming soon)"` and visible "Soon" pill.
- Replace marketing copy with: "Newsletter coming soon. Follow us on Instagram or Twitter for the latest drops and offers."

### S3 / P2: Shop page (`app/shop/page.tsx`)

**Purpose**: Reduce DB row payload size and harden the search input.

**Responsibilities (P2 — column projection)**:
- Replace `select("*")` with a `SHOP_COLUMNS` constant matching the homepage and admin shape: `"id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at"`.
- Cast result as `Product[]` (variants are still needed downstream by `ProductCard` → `addItem`).

**Responsibilities (S3 — search sanitization)**:
- Add a local `sanitizeSearch(raw: string | undefined): string | null` that:
  - Returns `null` for falsy or all-whitespace input.
  - Strips ILIKE meta-characters `%`, `_`, `\` via `replace(/[%_\\]/g, "")`.
  - Trims, then caps to `MAX_SEARCH_LEN = 100`.
- Call `query.ilike("name", \`%${search}%\`)` only when sanitized search is non-null.
- Mirrors the helper already used in `app/admin/products/page.tsx`.

### S4: OAuth redirect (`app/auth/login/LoginContent.tsx`)

**Purpose**: Anchor the OAuth `redirectTo` URL to a known origin to defend against open-redirect / origin-spoofing edge cases.

**Responsibilities**:
- Compute origin as:
  ```typescript
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    window.location.origin;
  ```
- Use `${origin}/auth/callback?redirect=${encodeURIComponent(redirect)}` as the `redirectTo` for `signInWithOAuth({ provider: "google", ... })`.

### P1 / Q4: Header (`components/layout/Header.tsx`)

**Purpose**: Throttle scroll re-renders and align cart-count rendering with the real store.

**Responsibilities (P1 — RAF throttle)**:
- Replace any direct `setIsScrolled(window.scrollY > 20)` per-event handler with the `requestAnimationFrame` + `queued` flag pattern:
  ```typescript
  let rafId = 0;
  let queued = false;
  const tick = () => { queued = false; setIsScrolled(window.scrollY > 20); };
  const handleScroll = () => {
    if (queued) return;
    queued = true;
    rafId = window.requestAnimationFrame(tick);
  };
  ```
- Cancel `rafId` in cleanup.

**Responsibilities (Q4 — useCart hook)**:
- Remove the `mounted` boolean/`useEffect` workaround used to suppress hydration mismatches around cart count.
- Replace with `const { itemCount } = useCart();` from `@/lib/hooks/useCart`, which already encapsulates the SSR-safe count.

### P3: Account page (`app/account/page.tsx`)

**Purpose**: Cap the orders fetch so accounts with hundreds of orders don't bloat the initial response.

**Responsibilities**:
- Append `.limit(20)` to the orders query.
- Document via comment that "load more" pagination is a deferred follow-up.

### P4: Font cleanup (`app/globals.css` + `app/layout.tsx`)

**Purpose**: Remove a duplicate `@import url(...)` font load and any `next/font` declarations for fonts no component actually uses (`JetBrains_Mono`).

**Responsibilities**:
- Delete the top-of-file `@import url(...)` line in `app/globals.css` if present (Inter and Playfair are already loaded via `next/font` in `layout.tsx`).
- In `app/layout.tsx`, drop the `JetBrains_Mono` import + variable wiring after grep confirms no component references `font-mono` from this loader. (Tailwind config may keep a `mono` font-family declaration; verify nothing renders it.)

### Q1: Product detail (`app/product/[slug]/ProductDetailClient.tsx`)

**Purpose**: Use Next.js' router instead of a hard `window.location` jump on Buy Now.

**Responsibilities**:
- Import `useRouter` from `next/navigation`.
- In the buy-now handler, replace `window.location.href = "/checkout"` with `router.push("/checkout")`.
- Update any stale comment referencing the previous mechanism.

### Q2: Cart store (`lib/store/cart.ts`)

**Purpose**: Make sure the file is treated as a client module by Next.js.

**Responsibilities**:
- Ensure the very first non-blank line is the `"use client";` directive (with semicolon).
- No other behavioral changes.

### Q5: Admin products client (`app/admin/products/AdminProductsClient.tsx`)

**Purpose**: Improve readability by colocating the `clearBusy` helper with the related `busyRow` state.

**Responsibilities**:
- Move the `clearBusy(id: string)` declaration to immediately follow the `busyRow` `useState` (and `localActive` `useState`), before the row-handler functions.
- Pure refactor — no behavior change.

### L1: Product form modal (`app/admin/products/ProductFormModal.tsx`)

**Purpose**: Stop a single-keystroke causing the entire 600-line form tree to re-render. Keep everything in one file (no new modules), but split into memoized section components.

**Section components (all in the same file, all wrapped with `React.memo`)**:
- `BasicsSection` — name, slug, category, description.
- `PricingSection` — price, compare-at price, stock, active toggle.
- `TagsSection` — tags chip input + chip list.
- `ImagesSection` — image URL list with thumbnails.
- `VariantsSection` — size/color/material/stock rows.
- `MetadataSection` — free-form key/value rows.

**Props pattern (one example, others analogous)**:
```typescript
interface BasicsSectionProps {
  name: string;
  slug: string;
  category: string;
  description: string;
  categoryOptions: string[];
  setField: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onNameBlur: () => void;
}

const BasicsSection = React.memo(function BasicsSection(
  props: BasicsSectionProps,
): JSX.Element { /* ... */ });
```

**Responsibilities**:
- Each section receives only the slice of state it edits + setter callbacks (which are stable via `useCallback`).
- The parent `ProductFormModal` continues to own the `FormState` and submit handler.
- No external API contract changes — `mode`, `isOpen`, `initial`, `categories`, `onClose`, `onSaved` props remain identical.

### L2: Checkout (`app/checkout/page.tsx`)

**Purpose**: Replace manual `<script>` injection with `next/script` so the loader plays nicely with Next's resource scheduling.

**Responsibilities**:
- Import `Script` from `next/script`.
- Render the Razorpay loader conditionally based on `step === "payment"`:
  ```typescript
  {step === "payment" && (
    <Script
      src="https://checkout.razorpay.com/v1/checkout.js"
      strategy="lazyOnload"
      onLoad={() => { /* mark ready */ }}
      onError={() => setPaymentError("Failed to load payment gateway. Please try again.")}
    />
  )}
  ```
- Remove `document.createElement("script")` / `appendChild` / `script.onload` / `script.onerror` plumbing inside `handlePayment`.
- Keep the existing `window.Razorpay` short-circuit so re-clicks on payment don't double-load the script.

### L3: Admin products API (`app/api/admin/products/route.ts`)

**Purpose**: Delete the dead `GET` handler — the admin UI fetches the list via the server component (`app/admin/products/page.tsx`), not this route.

**Responsibilities**:
- Remove the `export async function GET(...) { ... }` block in its entirety.
- Keep `POST` (create) untouched.
- Verify nothing imports or references this `GET` handler before deletion.

## Data Models

No new persistence models. Existing types (`Product`, `ProductListItem`, `ProductVariant`, `Order`, `Profile`, `User`, `CartItem`) defined in `lib/types/` are reused as-is.

### Helper-level type narrowing

```typescript
// In app/order-confirmation/page.tsx — local UUID guard.
const UUID_RE: RegExp =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// In app/shop/page.tsx — search sanitization helper.
function sanitizeSearch(raw: string | undefined): string | null;
const MAX_SEARCH_LEN = 100;

// Shared column projection constant pattern (also used in admin and homepage).
const SHOP_COLUMNS =
  "id,name,slug,category,price,compare_at_price,stock_quantity,images,tags,variants,is_active,created_at,updated_at";
```

## Algorithmic Pseudocode

### Order ownership verification (S1)

```typescript
async function resolveAuthorizedOrder(
  searchParams: { order_id?: string },
): Promise<{ orderId: string }> {
  const orderId = searchParams.order_id?.trim();

  // Pre: orderId may be undefined / empty / malformed.
  if (!orderId || !UUID_RE.test(orderId)) {
    notFound(); // throws — terminates request
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Anonymous viewers are redirected to login with a return path.
  if (!user) {
    redirect(
      `/auth/login?redirect=/order-confirmation?order_id=${orderId}`,
    );
  }

  // Defensive ownership check — RLS should already enforce this but
  // we double-check in case policies are loosened.
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, user_id")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !order) {
    notFound();
  }

  // Post: order.user_id === user.id, order.id === orderId.
  return { orderId: order.id };
}
```

**Preconditions**: `searchParams.order_id` may be any string or undefined.
**Postconditions**: Returns `{ orderId }` only when (a) the id is a v4 UUID, (b) the user is signed in, and (c) the user owns the order. Otherwise throws via `notFound()` or `redirect()`.

### Search sanitization (S3)

```typescript
function sanitizeSearch(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[%_\\]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_SEARCH_LEN);
}
```

**Preconditions**: `raw` may be any string or undefined.
**Postconditions**:
- Returns `null` ⟺ input is falsy, all-whitespace, or composed only of stripped characters.
- Otherwise returns a string `s` such that:
  - `s.length <= MAX_SEARCH_LEN` (100)
  - `s` contains none of `%`, `_`, `\`
  - `s` is the trimmed prefix of the cleaned input.

### RAF-throttled scroll handler (P1)

```typescript
useEffect(() => {
  let rafId = 0;
  let queued = false;

  const tick = (): void => {
    queued = false;
    setIsScrolled(window.scrollY > 20);
  };

  const handleScroll = (): void => {
    if (queued) return;
    queued = true;
    rafId = window.requestAnimationFrame(tick);
  };

  window.addEventListener("scroll", handleScroll, { passive: true });
  handleScroll(); // capture initial scroll position
  return () => {
    window.removeEventListener("scroll", handleScroll);
    if (rafId) window.cancelAnimationFrame(rafId);
  };
}, []);
```

**Loop invariant**: At most one `rAF` callback is queued at a time; subsequent scroll events while `queued === true` are coalesced into the next paint.

### Razorpay loader via next/script (L2)

```typescript
// Conditional mount inside the page JSX:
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

`handlePayment` becomes:
```typescript
async function handlePayment() {
  // ... create order via /api/orders ...
  if (window.Razorpay) {
    openRazorpayModal(orderData, address);
    return;
  }
  // The <Script> tag's onLoad handler will fire and set razorpayReady.
  // We can either: (a) await razorpayReady via a polling effect, or
  // (b) read window.Razorpay lazily once user retries.
  // Implementation detail handled in the task.
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Order confirmation requires authenticated ownership

For all `(orderId, viewerUser)` pairs where the order exists in the `orders` table, the order-confirmation route renders `OrderConfirmationContent` if and only if `viewerUser` is signed in **and** `orders.user_id = viewerUser.id`. In every other case, the route returns 404 (via `notFound()`) or 302 to login (via `redirect()`).

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 2: Search sanitization removes ILIKE wildcards and bounds length

For all input strings `raw`, the result `s = sanitizeSearch(raw)` satisfies: `s === null` (when input is empty after cleaning) **or** `(s.length ≤ 100) ∧ (¬(s contains '%' or '_' or '\\'))`.

**Validates: Requirements 4.1, 4.2**

### Property 3: OAuth redirect origin matches configured app URL when set

For all OAuth login attempts, when `process.env.NEXT_PUBLIC_APP_URL` is a non-empty string, the `redirectTo` URL passed to `signInWithOAuth` has its origin equal to `NEXT_PUBLIC_APP_URL` (with any trailing slash stripped). When the env var is unset, origin falls back to `window.location.origin`.

**Validates: Requirements 5.1, 5.2**

### Property 4: Scroll handler invokes state setter at most once per animation frame

For all scroll-event sequences within a single animation frame, the throttled handler in `Header.tsx` calls `setIsScrolled` at most once (via the queued `rAF` callback). After unmount, no further `setIsScrolled` invocations occur.

**Validates: Requirements 6.1, 6.2**

### Property 5: Shop and homepage product queries omit large blob columns

For all server-side product list queries on the homepage and shop routes, the SELECT clause does not include `description` or `metadata` columns; only the projected list defined by `FEATURED_COLUMNS` / `SHOP_COLUMNS` is requested.

**Validates: Requirements 7.1, 7.2**

### Property 6: Account page returns at most 20 orders

For all account-page renders for any signed-in user, the orders prop passed to `AccountClient` has length ≤ 20.

**Validates: Requirements 8.1**

### Property 7: Globals.css contains no `@import url(...)` font import; layout loads only fonts referenced by code

After this feature ships, `app/globals.css` contains no `@import url(...)` declaration that loads remote fonts, and `app/layout.tsx` declares `next/font` loaders only for fonts referenced by at least one component or a stylesheet (verified via grep).

**Validates: Requirements 9.1, 9.2**

### Property 8: Buy Now navigates via `useRouter` rather than full reload

For all Buy Now interactions on the product detail page, navigation to `/checkout` uses `router.push("/checkout")` and does not trigger a full document reload (no `window.location.href` assignment).

**Validates: Requirements 10.1**

### Property 9: Cart store module is client-side

The `lib/store/cart.ts` file declares `"use client";` as its first non-blank line.

**Validates: Requirements 11.1**

### Property 10: ProductFormModal section components are memoized

For all section components (`BasicsSection`, `PricingSection`, `TagsSection`, `ImagesSection`, `VariantsSection`, `MetadataSection`), the exported value is a `React.memo`-wrapped component whose props consist only of the slice of state that section edits plus stable setter callbacks.

**Validates: Requirements 15.1, 15.2**

### Property 11: Razorpay loader is mounted via `next/script` and only when needed

For all checkout renders, the Razorpay `checkout.js` script is loaded via a `<Script src="..." strategy="lazyOnload" />` element that is mounted only while `step === "payment"`. No `document.createElement("script")` for `checkout.razorpay.com` exists in the file.

**Validates: Requirements 16.1, 16.2**

### Property 12: Admin products route exposes no `GET` handler

The module `app/api/admin/products/route.ts` exports `POST` but does not export `GET`. A `GET /api/admin/products` request returns 405 (Next.js default for missing handlers).

**Validates: Requirements 17.1**

### Property 13: Newsletter input is non-interactive

For all renders of `<Footer />`, the newsletter `<input>` element has `disabled` set, has placeholder copy indicating "coming soon", and the surrounding component contains no submit handler, no `setTimeout`, and no `useState` for a subscribed/success state.

**Validates: Requirements 3.1, 3.2, 12.1**

### Property 14: Homepage tolerates query failure

For all server renders of `/`, when `supabase.from("products").select(...)` returns `{ data: null }` or `{ error: ... }`, the page renders without throwing; the featured-products section is omitted but the rest of the page (hero, trust bar, categories, closing band) renders.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 15: Homepage SEO metadata exists

The `/` route exports a `metadata: Metadata` value with non-empty `title` and `description` strings.

**Validates: Requirements 1.4**

### Property 16: Header cart count comes from `useCart` hook

For all renders of `<Header />`, the badge count value is sourced from `useCart()`'s `itemCount` field; the component does not maintain a local `mounted` boolean to gate cart-count rendering.

**Validates: Requirements 13.1**

### Property 17: AdminProductsClient declares `clearBusy` adjacent to `busyRow` state

In `app/admin/products/AdminProductsClient.tsx`, the `clearBusy` function declaration appears in the source after the `busyRow` (and adjacent `localActive`) `useState` declarations and before any of the `handle*` async row handlers.

**Validates: Requirements 14.1**

## Error Handling

### Scenario 1: Order confirmation with invalid or unknown `order_id`

**Condition**: `order_id` query param is missing, malformed (not a v4 UUID), or refers to a row that doesn't exist or doesn't belong to the current user.
**Response**: `notFound()` — Next.js renders the 404 page.
**Recovery**: User navigates back to `/account` or `/shop` via the standard 404 layout.

### Scenario 2: Order confirmation viewed anonymously

**Condition**: `order_id` is well-formed but no Supabase session exists.
**Response**: `redirect('/auth/login?redirect=/order-confirmation?order_id=<orderId>')`.
**Recovery**: After login, the redirect param brings the user back to the confirmation page where the ownership check then runs.

### Scenario 3: Razorpay script fails to load (L2)

**Condition**: `next/script` `onError` fires (network error, ad-blocker, CORS).
**Response**: Set `paymentError` to "Failed to load payment gateway. Please try again." and reset `isProcessing` to `false`.
**Recovery**: User can retry the payment step; on retry the `<Script>` tag remounts and re-attempts.

### Scenario 4: Homepage Supabase query fails (C1)

**Condition**: `supabase.from("products").select(...)` returns an error or `null` data.
**Response**: Featured-products section is conditionally rendered only when `products.length > 0`, so the page silently omits it.
**Recovery**: None needed — non-critical degradation.

### Scenario 5: Search sanitization removes everything (S3)

**Condition**: `raw` consists only of `%`, `_`, `\`, or whitespace.
**Response**: `sanitizeSearch` returns `null`; the calling code skips the `.ilike()` filter, so the unfiltered (but otherwise constrained) product list is returned.
**Recovery**: None needed — graceful degradation matches "no search applied".

## Testing Strategy

### Unit Testing Approach

Unit tests focus on pure helpers and small refactors:
- `sanitizeSearch` — boundary inputs (empty, all-whitespace, only wildcards, > 100 chars, mixed).
- UUID guard regex — valid v4, invalid format, lowercase/uppercase.
- `OrderConfirmationContent` — renders the truncated order id from props.

### Property-Based Testing Approach

PBT is used for the few helpers with universally-quantified behavior:
- `sanitizeSearch` (Property 2): for all string inputs, output (when non-null) has bounded length and excludes the three meta-characters.
- UUID guard regex: for all v4 UUIDs, regex matches; for fuzz strings of similar shape with one character replaced, mismatches.

**Property Test Library**: `fast-check` (matches the JS/TS ecosystem; no PBT framework currently installed, so this would be an optional dev dependency).

For most other findings (configuration changes, file restructures, JSX refactors, `next/script` migration), property-based testing is **not appropriate** — these are structural / one-shot changes with no meaningful input variation. They are validated via:
- Static analysis (`npm run lint`, `npx tsc --noEmit`).
- Targeted unit tests where helpers exist.
- Manual smoke verification (navigate to `/`, `/shop`, `/order-confirmation?order_id=fake-uuid`, `/checkout`).

### Integration Testing Approach

A small set of route-level integration tests using the existing Next.js test harness (or Playwright if introduced) verifies:
- `/order-confirmation?order_id=<not-owned>` returns 404.
- `/order-confirmation?order_id=<owned>` (with auth cookie) renders the success view.
- `/shop?search=%25` returns the same result set as `/shop` (sanitization removes the wildcard).
- `/api/admin/products` `GET` returns 405 (handler removed).

These are configured as targeted examples (1–3 cases each), not property tests.

## Performance Considerations

- **Column projection** (P2, C1) reduces row payload size on shop and homepage queries by skipping `description` and `metadata` blobs (which can be large free-form JSONB).
- **RAF throttling** (P1) limits scroll-driven re-renders to one per frame, eliminating the per-pixel state churn on long-scroll pages.
- **Order pagination cap** (P3) bounds the account-page query to 20 rows, which is also a UX win for long-tenured customers.
- **`next/script` lazy load** (L2) defers Razorpay's checkout.js until the user reaches the payment step instead of injecting at render time.
- **Memoized form sections** (L1) eliminate quadratic re-render cost in `ProductFormModal` for typists.

## Security Considerations

- **S1 (order ownership)** is the highest-impact fix: the prior client-side render let any authenticated user read any order id by crafting the URL. The new server-side `eq("user_id", user.id)` filter, together with existing RLS, closes that gap.
- **S3 (search sanitization)** prevents ILIKE wildcard escalation. While Supabase still parameterizes the value, allowing user input to inject `%` into the pattern lets attackers construct expensive matching queries.
- **S4 (OAuth origin)** removes a subtle reliance on `window.location.origin` for the OAuth callback URL. In environments behind reverse proxies or with rewritten host headers, this can drift from the configured app URL and break the OAuth handshake.
- **S5 / Q3 (newsletter)** removes user-visible "we received your subscription!" copy that wasn't backed by any storage — an honesty fix more than a security one, but it also eliminates a `setTimeout`-driven state machine that could leak across unmounts.

## Dependencies

### External (no version changes)

- `next@14.2.35` — server components, `next/script`, `next/font`, `next/navigation`.
- `react@18` — `React.memo`, `useRouter`.
- `@supabase/ssr` and `@supabase/supabase-js` — server / browser clients.
- `zustand@5` — cart store.
- `framer-motion`, `lucide-react`, `sonner` — already used by current components.

### Internal modules referenced

- `@/lib/supabase/server` — `createServerSupabaseClient`.
- `@/lib/supabase/admin` — `createAdminClient` (already used by API routes).
- `@/lib/types` — `Product`, `ProductVariant`, `Order`, etc.
- `@/lib/marketplace/images` — `HOMEPAGE_HERO_IMAGES`, `CATEGORY_HERO_IMAGES`.
- `@/lib/hooks/useCart` — SSR-safe cart count hook (used by P1/Q4).
- `@/components/marketplace/{TrustBar,PromoStrip,CategoryTile}` — reused by C1.
- `@/components/product/ProductCard` — reused by C1.

### Optional dev dependency (only if PBT is added)

- `fast-check` — only needed if the optional property-based tests for `sanitizeSearch` and the UUID guard are implemented.

## Verification

- `npm run lint` exits 0.
- `npx tsc --noEmit` exits 0.
- Smoke navigation: `/`, `/shop`, `/shop?search=%25`, `/order-confirmation?order_id=00000000-0000-0000-0000-000000000000` (should 404), `/checkout` (Razorpay still loads).

## Non-goals

- No new database tables or migrations (S5 → "coming soon" instead of a real backend).
- No restructure of `ProductFormModal` form-state shape beyond memoization.
- No SEO additions (sitemap, robots.txt) — flagged for a future task.
