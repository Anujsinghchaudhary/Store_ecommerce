# Requirements Document

## Introduction

Implements the 17 round-2 audit findings on the Grablt storefront — a Next.js 14 / React 18 / TypeScript / Supabase / Tailwind project. The work covers one critical homepage rebuild, four security fixes, four performance fixes, five quality fixes, and three low-priority cleanups. No new infrastructure, dependencies, or database tables are introduced. Requirement numbering matches the `Validates: Requirements X.Y` references already used in `design.md` so each correctness property in the design maps cleanly back to one or more acceptance criteria here.

## Glossary

- **Storefront**: The Grablt Next.js 14 application under `app/` and `components/`.
- **Homepage_Renderer**: The server component at `app/page.tsx` responsible for rendering `/`.
- **Order_Confirmation_Page**: The server component at `app/order-confirmation/page.tsx`.
- **Order_Confirmation_View**: The client component `app/order-confirmation/OrderConfirmationContent.tsx` that renders order details after server-side authorization.
- **Footer_Component**: The component at `components/layout/Footer.tsx`.
- **Header_Component**: The component at `components/layout/Header.tsx`.
- **Shop_Page**: The server component at `app/shop/page.tsx`.
- **Login_Component**: The client component at `app/auth/login/LoginContent.tsx`.
- **Account_Page**: The server component at `app/account/page.tsx`.
- **Globals_Stylesheet**: `app/globals.css`.
- **Root_Layout**: `app/layout.tsx`.
- **Product_Detail_Client**: The client component at `app/product/[slug]/ProductDetailClient.tsx`.
- **Cart_Store**: The Zustand store at `lib/store/cart.ts`.
- **Admin_Products_Client**: The client component at `app/admin/products/AdminProductsClient.tsx`.
- **Product_Form_Modal**: The component at `app/admin/products/ProductFormModal.tsx`.
- **Checkout_Page**: The page component at `app/checkout/page.tsx`.
- **Admin_Products_Route**: The API route at `app/api/admin/products/route.ts`.
- **Search_Sanitizer**: The local helper `sanitizeSearch()` to be added to the Shop_Page.
- **Authorized_Order_Resolver**: The local helper inside Order_Confirmation_Page that validates UUID, authentication, and ownership.
- **FEATURED_COLUMNS / SHOP_COLUMNS**: Column projection constants referencing `id, name, slug, category, price, compare_at_price, stock_quantity, images, tags, variants, is_active, created_at, updated_at` (mirroring the `LIST_COLUMNS` pattern already used in `app/admin/products/page.tsx`).
- **NEXT_PUBLIC_APP_URL**: Public environment variable holding the canonical origin of the deployed application.

## Requirements

### Requirement 1: Marketplace Homepage (Critical C1)

**User Story:** As a visitor, I want a marketplace-style homepage at `/`, so that I can browse featured products, categories, and trust signals when I land on the site.

#### Acceptance Criteria

1. THE Homepage_Renderer SHALL fetch up to 8 active products from the `products` table using a column projection equal to `FEATURED_COLUMNS`.
2. IF the products query returns an error or null data, THEN THE Homepage_Renderer SHALL render the page without throwing and SHALL omit the featured-products section.
3. THE Homepage_Renderer SHALL render `<TrustBar />`, `<PromoStrip />`, a hero section with a `font-serif` headline plus "Browse Shop" and "View Collections" CTAs, a category-tile grid containing 4 to 6 `<CategoryTile />` instances drawn from `CATEGORY_HERO_IMAGES`, and a featured-product grid using `<ProductCard />` instances at four columns on desktop and two columns on mobile.
4. THE Homepage_Renderer SHALL export a `metadata` value of type `Metadata` from `next` with non-empty `title` and `description` fields.

### Requirement 2: Order Confirmation Authorization (Security S1)

**User Story:** As a customer, I want my order confirmation to be visible only to me, so that other authenticated users cannot read my order details by guessing or crafting an order id.

#### Acceptance Criteria

1. IF the Order_Confirmation_Page receives a `searchParams.order_id` that is missing or not a v4 UUID, THEN THE Order_Confirmation_Page SHALL invoke `notFound()`.
2. WHEN the Order_Confirmation_Page is rendered without an authenticated Supabase session, THE Order_Confirmation_Page SHALL redirect to `/auth/login?redirect=/order-confirmation?order_id=<orderId>`.
3. WHEN the Order_Confirmation_Page receives a well-formed `order_id` from an authenticated user, THE Order_Confirmation_Page SHALL render the Order_Confirmation_View only when a row exists in `orders` with `id = order_id` AND `user_id = auth.user.id`; otherwise THE Order_Confirmation_Page SHALL invoke `notFound()`.

### Requirement 3: Footer Newsletter "Coming Soon" (Security S5)

**User Story:** As a visitor, I want honest signals from the footer newsletter, so that I am not misled into believing my email was captured by a backend that does not exist.

#### Acceptance Criteria

1. THE Footer_Component SHALL render the newsletter `<input>` element with the `disabled` attribute set and a placeholder containing the phrase "coming soon".
2. THE Footer_Component SHALL display copy directing visitors to follow the brand on Instagram or Twitter for updates.

### Requirement 4: Shop Search Sanitization (Security S3)

**User Story:** As a site operator, I want shop search input sanitized before it reaches Supabase ILIKE, so that user input cannot inject wildcard meta-characters or unbounded length strings.

#### Acceptance Criteria

1. WHEN the Shop_Page receives a `searchParams.search` value that contains the characters `%`, `_`, or `\`, THE Search_Sanitizer SHALL strip those characters before the value is used in an `.ilike()` clause.
2. WHEN the Shop_Page receives a `searchParams.search` value longer than 100 characters, THE Search_Sanitizer SHALL truncate the trimmed value to at most 100 characters before the value is used in an `.ilike()` clause.

### Requirement 5: OAuth Redirect Origin (Security S6)

**User Story:** As a site operator, I want OAuth callback URLs anchored to the configured app URL, so that origin spoofing or proxy-rewritten host headers do not redirect users to an unintended origin.

#### Acceptance Criteria

1. WHEN `process.env.NEXT_PUBLIC_APP_URL` is a non-empty string, THE Login_Component SHALL pass a `redirectTo` value to `signInWithOAuth` whose origin equals `NEXT_PUBLIC_APP_URL` with any single trailing slash stripped.
2. WHEN `process.env.NEXT_PUBLIC_APP_URL` is unset or empty, THE Login_Component SHALL fall back to `window.location.origin` for the `redirectTo` origin.

### Requirement 6: RAF-Throttled Scroll Handler (Performance P1)

**User Story:** As a visitor, I want smooth scrolling without per-pixel state churn in the header, so that scroll performance remains steady on long pages.

#### Acceptance Criteria

1. WHILE the Header_Component is mounted and a scroll event is dispatched, THE Header_Component SHALL invoke `setIsScrolled` at most once per animation frame using a `requestAnimationFrame` queued-flag pattern.
2. WHEN the Header_Component unmounts, THE Header_Component SHALL cancel any pending `requestAnimationFrame` callback and remove the `scroll` listener it registered.

### Requirement 7: Column-Projected Product Queries (Performance P2)

**User Story:** As a site operator, I want list-page product queries to project only the fields the UI needs, so that DB row payload size is reduced and large blob columns are not transferred.

#### Acceptance Criteria

1. THE Shop_Page SHALL select the column list defined by `SHOP_COLUMNS` (excluding `description` and `metadata`) when querying the `products` table.
2. THE Homepage_Renderer SHALL select the column list defined by `FEATURED_COLUMNS` (excluding `description` and `metadata`) when querying the `products` table.

### Requirement 8: Account Orders Pagination Cap (Performance P3)

**User Story:** As an account holder with many orders, I want my account page to load quickly, so that historical orders do not bloat the initial response.

#### Acceptance Criteria

1. THE Account_Page SHALL append `.limit(20)` to the orders query so the orders prop passed to `<AccountClient />` has a length of at most 20.

### Requirement 9: Font Import Cleanup (Performance P4)

**User Story:** As a site operator, I want the font pipeline to load only what is referenced, so that duplicate or unused font declarations do not waste bandwidth.

#### Acceptance Criteria

1. THE Globals_Stylesheet SHALL contain no `@import url(...)` declaration that loads remote fonts.
2. THE Root_Layout SHALL declare `next/font` loaders only for fonts that are referenced by at least one component or stylesheet in the codebase.

### Requirement 10: Buy Now Uses `useRouter` (Quality Q6)

**User Story:** As a customer, I want Buy Now navigation to use the Next.js client router, so that SPA navigation is preserved instead of triggering a full document reload.

#### Acceptance Criteria

1. WHEN the Buy Now action is triggered on the Product_Detail_Client, THE Product_Detail_Client SHALL call `router.push("/checkout")` from `next/navigation` and SHALL NOT assign to `window.location.href`.

### Requirement 11: Cart Store `"use client"` Directive (Quality Q8)

**User Story:** As a developer, I want the cart store treated as a client module, so that Next.js does not attempt to bundle it as a server module and break the React-state hooks it uses.

#### Acceptance Criteria

1. THE Cart_Store SHALL declare `"use client";` as its first non-blank line.

### Requirement 12: Footer Subscribe-State Removal (Quality Q7)

**User Story:** As a developer, I want the Footer_Component free of leftover subscribed/success state and timers, so that the component is server-renderable and there are no `setTimeout` leaks across unmounts.

#### Acceptance Criteria

1. THE Footer_Component SHALL contain no `useState`, `useEffect`, or `setTimeout` calls related to a newsletter subscribed/success state.

### Requirement 13: Header Cart Count via `useCart` Hook (Quality Q9)

**User Story:** As a developer, I want the Header cart badge to read its count from the shared `useCart` hook, so that there is a single source of truth and no `mounted`-flag hydration workaround is needed.

#### Acceptance Criteria

1. THE Header_Component SHALL source the cart badge count from `useCart()`'s `itemCount` field and SHALL NOT maintain a local `mounted` boolean to gate cart-count rendering.

### Requirement 14: AdminProductsClient Code Reorder (Quality Q5)

**User Story:** As a developer, I want `clearBusy` declared next to the `busyRow` state it manipulates, so that the file is easier to read and review.

#### Acceptance Criteria

1. THE Admin_Products_Client SHALL declare `clearBusy` after the `busyRow` and `localActive` `useState` hooks and before any `handle*` async row handler.

### Requirement 15: ProductFormModal Memoized Sections (Low L1)

**User Story:** As an admin filling in the product form, I want each field section to render independently, so that a keystroke in one input does not re-render the entire 600-line form tree.

#### Acceptance Criteria

1. THE Product_Form_Modal SHALL define `BasicsSection`, `PricingSection`, `TagsSection`, `ImagesSection`, `VariantsSection`, and `MetadataSection` as in-file components wrapped with `React.memo`.
2. THE Product_Form_Modal SHALL pass each section component only the slice of `FormState` that section edits along with stable setter callbacks (memoized via `useCallback`).

### Requirement 16: Razorpay Loaded via `next/script` (Low L2)

**User Story:** As a customer reaching the payment step, I want the Razorpay loader managed by Next.js's resource scheduler, so that the script integrates with Next's lifecycle and is loaded only when needed.

#### Acceptance Criteria

1. WHILE the Checkout_Page `step` equals `"payment"`, THE Checkout_Page SHALL render a `<Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />` element with `onLoad` and `onError` handlers wired to the existing payment-state and payment-error setters.
2. THE Checkout_Page SHALL contain no `document.createElement("script")` invocation that targets `checkout.razorpay.com`.

### Requirement 17: Admin Products `GET` Handler Removal (Low L3)

**User Story:** As a developer, I want dead route handlers removed, so that the admin products API surface only exposes endpoints that are actually consumed.

#### Acceptance Criteria

1. THE Admin_Products_Route SHALL NOT export a `GET` handler; it SHALL continue to export `POST` for product creation.
