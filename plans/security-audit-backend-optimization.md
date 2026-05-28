# Security Audit & Backend Optimization Plan

## Executive Summary

A comprehensive security audit of the Grablt storefront backend has been completed. The codebase has a solid foundation — proper Zod validation, HMAC signature verification with `crypto.timingSafeEqual`, security headers in `next.config.mjs`, and environment variable isolation. However, **19 security issues** ranging from **CRITICAL** to **LOW** have been identified, along with several backend optimization opportunities.

---

## Architecture Overview

```mermaid
graph TB
    Client[Browser Client] --> Middleware[middleware.ts]
    Middleware --> |Auth Check| ProtectedRoutes[/account /checkout /orders]
    Middleware --> |Pass-through| PublicRoutes[/shop /product /about]
    
    Client --> |POST| APIOrders[/api/orders]
    Client --> |POST| APIVerify[/api/verify-payment]
    Client --> |GET| APISeed[/api/seed]
    Client --> |GET| APIHealth[/api/health]
    Client --> |GET| AuthCallback[/auth/callback]
    
    APIOrders --> |Service Role| SupabaseAdmin[Supabase Admin Client]
    APIVerify --> |Service Role| SupabaseAdmin
    APISeed --> |Service Role| SupabaseAdmin
    
    APIOrders --> |Basic Auth| RazorpayAPI[Razorpay API]
    APIVerify --> |HMAC Verify| RazorpaySignature[Razorpay Signature]
    
    AuthCallback --> |Code Exchange| SupabaseServer[Supabase Server Client]
    
    subgraph Security Layers
        SL1[Zod Input Validation]
        SL2[Supabase RLS - Row Level Security]
        SL3[HMAC Signature Verification]
        SL4[Security Headers + CSP]
    end
```

---

## Findings by Severity

### 🔴 CRITICAL — Must Fix Before Production

#### C1: No Authentication on `/api/verify-payment`
- **File:** [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts:13)
- **Issue:** The endpoint has **no auth check** — anyone can POST to it with a valid `order_id` and Razorpay signature. While the HMAC check prevents forging signatures, an attacker who intercepts a legitimate signature could replay it.
- **Impact:** Payment confirmation bypass, unauthorized order status changes
- **Fix:** Add `createServerSupabaseClient()` + `supabase.auth.getUser()` check at the top, same as `/api/orders`

#### C2: No Server-Side Price Verification in `/api/orders`
- **File:** [`app/api/orders/route.ts`](app/api/orders/route.ts:67)
- **Issue:** The `total_amount` is calculated from client-submitted `unit_price` values. A malicious user can submit `unit_price: 1` for a ₹45,999 watch and the server will create the order at that price.
- **Impact:** Price manipulation — users can buy products at arbitrary prices
- **Fix:** Fetch actual product prices from the database using `product_id` and compute `total_amount` server-side. Ignore client-submitted `unit_price` entirely.

#### C3: No User Ownership Check in `/api/verify-payment`
- **File:** [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts:57)
- **Issue:** The order fetch query `.eq("id", order_id).eq("razorpay_order_id", razorpay_order_id)` does **not** filter by `user_id`. Any authenticated user could confirm another users order if they know the order ID.
- **Impact:** Cross-user order manipulation
- **Fix:** Add `.eq("user_id", user.id)` to the query after adding auth check from C1

#### C4: Open Redirect in `/auth/callback`
- **File:** [`app/auth/callback/route.ts`](app/auth/callback/route.ts:9)
- **Issue:** The `redirect` parameter from the URL is used directly: `NextResponse.redirect(`${origin}${redirect}`)`. An attacker can craft a link like `/auth/callback?code=VALID&redirect=https://evil.com` to redirect users post-login.
- **Impact:** Phishing attacks, credential theft via redirect
- **Fix:** Validate that `redirect` starts with `/` and does not contain `//` or protocol prefixes. Whitelist allowed redirect paths.

---

### 🟠 HIGH — Should Fix Before Production

#### H1: No Rate Limiting on Any API Route
- **Files:** All routes in [`app/api/`](app/api/)
- **Issue:** No rate limiting exists on any endpoint. `/api/orders` and `/api/verify-payment` can be hammered. Auth endpoints (`/auth/login`, `/auth/register`) have no brute-force protection.
- **Impact:** Brute-force attacks, credential stuffing, DDoS amplification
- **Fix:** Implement a lightweight in-memory rate limiter using a sliding window counter. For Vercel deployments, use Vercel Edge Config or Upstash Redis. For self-hosted, use a simple Map-based token bucket.

#### H2: Error Details Leaked in API Responses
- **Files:**
  - [`app/api/orders/route.ts`](app/api/orders/route.ts:139) — `{ error: "Internal server error", details: message }`
  - [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts:109) — `{ error: "Internal server error", details: message }`
  - [`app/api/seed/route.ts`](app/api/seed/route.ts:251) — `{ error: "Internal error", details: String(error) }`
  - [`app/api/orders/route.ts`](app/api/orders/route.ts:99) — Razorpay error details forwarded to client
- **Issue:** Internal error messages, stack traces, and third-party error responses are forwarded to the client. This leaks implementation details.
- **Impact:** Information disclosure aiding further attacks
- **Fix:** In production, return generic error messages. Log detailed errors server-side only. Never forward Razorpay/Supabase error details to the client.

#### H3: No Stock Validation Before Order Creation
- **File:** [`app/api/orders/route.ts`](app/api/orders/route.ts:66)
- **Issue:** Orders are created without checking if products are in stock. Stock is only decremented after payment verification, but there is no pre-check. Users can order out-of-stock items.
- **Impact:** Overselling, failed fulfillments, customer dissatisfaction
- **Fix:** Before creating the Razorpay order, query product stock levels and validate that requested quantities are available. Consider a soft-reserve mechanism.

#### H4: No CSRF Protection
- **Files:** All POST API routes
- **Issue:** No CSRF tokens or origin validation. While SameSite cookies provide some protection, the API can be called from any origin if cookies are sent cross-site in certain browser configurations.
- **Impact:** Cross-site request forgery on order creation and payment verification
- **Fix:** Validate the `Origin` or `Referer` header on all POST requests. Alternatively, implement a double-submit cookie pattern.

#### H5: Razorpay Script Loaded Without SRI
- **File:** [`app/checkout/page.tsx`](app/checkout/page.tsx:78)
- **Issue:** `script.src = "https://checkout.razorpay.com/v1/checkout.js"` is loaded dynamically without `integrity` or `crossorigin` attributes. If Razorpay CDN is compromised, malicious code executes in the page context.
- **Impact:** Supply-chain XSS — full page compromise
- **Fix:** Add `script.integrity = "sha384-HASH"` and `script.crossOrigin = "anonymous"` when loading the script. Pin the hash and update it when Razorpay updates their script.

---

### 🟡 MEDIUM — Should Fix Soon

#### M1: `/api/seed` Endpoint Not Fully Hardened
- **File:** [`app/api/seed/route.ts`](app/api/seed/route.ts:205)
- **Issue:** The production check (`NODE_ENV === "production"`) is good, but:
  1. The `SEED_SECRET` check is optional — if not set, the endpoint is wide open in dev/staging
  2. No rate limiting
  3. The endpoint responds to GET, which means browser prefetch/navigation could trigger it
  4. Error at line 251 leaks `String(error)` which could expose DB connection details
- **Impact:** Unintended database resets, information disclosure
- **Fix:** Make `SEED_SECRET` mandatory even in dev. Add rate limiting. Consider requiring POST method instead of GET.

#### M2: No Request Body Size Limits
- **Files:** All POST API routes
- **Issue:** No explicit body size limits. `request.json()` will parse arbitrarily large payloads.
- **Impact:** Memory exhaustion, DoS vector
- **Fix:** Add body size validation before parsing JSON. Limit to 10KB for orders, 2KB for payment verification.

#### M3: Weak Password Policy
- **File:** [`app/auth/login/LoginContent.tsx`](app/auth/login/LoginContent.tsx:15) and [`app/auth/register/page.tsx`](app/auth/register/page.tsx:16)
- **Issue:** Password minimum is only 6 characters with no complexity requirements. This is below modern standards.
- **Impact:** Weak passwords lead to account compromise
- **Fix:** Enforce minimum 8 characters with at least one uppercase, one lowercase, one digit. Add zod `.min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)` pattern.

#### M4: No Idempotency for Order Creation
- **File:** [`app/api/orders/route.ts`](app/api/orders/route.ts:36)
- **Issue:** If the user double-clicks or the network retries, multiple identical orders can be created. The receipt uses `Date.now()` which is unique per call but doesn't prevent duplicates.
- **Impact:** Duplicate orders, duplicate Razorpay charges, customer confusion
- **Fix:** Accept an `idempotency_key` from the client (UUID generated on form submit). Check if an order with that key already exists before creating a new one.

#### M5: Race Condition in Payment Verification
- **File:** [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts:72)
- **Issue:** The double-processing guard (`if order.status === "confirmed"`) is not atomic. Two concurrent requests could both read `status: "pending"` and proceed to update.
- **Impact:** Double stock decrement, inconsistent state
- **Fix:** Use a Supabase RPC or stored procedure that atomically checks and updates the status in a single transaction. Alternatively, use `UPDATE ... WHERE status = 'pending' RETURNING *` pattern.

#### M6: No HTTP Method Validation
- **Files:** All API routes
- **Issue:** Next.js App Router exports specific handlers (`GET`, `POST`), so unmatched methods get 405 automatically. However, there is no explicit method validation in middleware for API routes.
- **Impact:** Low — Next.js handles this, but defense-in-depth is better
- **Fix:** Add explicit method allowlist checks in API route handlers as a safety net.

---

### 🟢 LOW — Nice to Have / Hardening

#### L1: No Security Audit Logging
- **Files:** All API routes
- **Issue:** No logging of security events — failed auth attempts, payment verification failures, rate limit hits. The `SecurityEvent` type exists in [`lib/types.ts`](lib/types.ts:81) but is never used.
- **Impact:** No forensic capability after a breach
- **Fix:** Implement audit logging to a `security_events` table via the admin client. Log: failed auth, payment failures, rate limit triggers, order creation.

#### L2: Supabase Client Not Singleton-Optimized
- **File:** [`lib/supabase/server.ts`](lib/supabase/server.ts:4)
- **Issue:** `createServerSupabaseClient()` creates a new client instance on every call. In a single request, multiple calls to this function create redundant clients.
- **Impact:** Performance overhead, unnecessary memory allocation
- **Fix:** Cache the client instance per-request using AsyncLocalStorage or a module-level cache with request-scoped invalidation.

#### L3: CSP Allows `unsafe-inline` and `unsafe-eval`
- **File:** [`next.config.mjs`](next.config.mjs:48)
- **Issue:** `script-src 'self' 'unsafe-inline' 'unsafe-eval'` significantly weakens CSP. `unsafe-eval` allows `eval()` calls. `unsafe-inline` allows inline script injection.
- **Impact:** Reduced XSS protection from CSP
- **Fix:** Remove `unsafe-eval` if possible. Use nonce-based CSP for inline scripts. Razorpay may require `unsafe-eval` — document this as an accepted risk and add a comment.

#### L4: No Rate Limit Headers in Responses
- **Files:** All API routes
- **Issue:** No `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` headers.
- **Impact:** Clients cannot adapt behavior based on rate limits
- **Fix:** Include standard rate limit headers when rate limiting is implemented (from H1).

#### L5: Health Endpoint Exposes Version
- **File:** [`app/api/health/route.ts`](app/api/health/route.ts:13)
- **Issue:** `npm_package_version` is exposed. Attackers can target specific versions with known vulnerabilities.
- **Impact:** Information disclosure for targeted attacks
- **Fix:** Remove version from health endpoint or restrict it to internal-only access via header check.

#### L6: Cart State Stored Client-Side Only
- **File:** [`lib/store/cart.ts`](lib/store/cart.ts:24)
- **Issue:** Cart is persisted in `localStorage` via Zustand. Prices in the cart come from client-side product data. If product prices change, the cart shows stale prices until the user refreshes the product page.
- **Impact:** Price mismatch between cart and actual prices (mitigated by C2 fix — server always uses DB prices)
- **Fix:** After C2 is fixed, the server-side price verification makes this a UX issue rather than a security issue. Optionally, add a cart price refresh mechanism.

---

## Payment Flow Security Diagram

```mermaid
sequenceDiagram
    participant U as User Browser
    participant C as Checkout Page
    participant AO as /api/orders
    participant R as Razorpay API
    participant VP as /api/verify-payment
    participant DB as Supabase DB

    U->>C: Click Pay
    C->>AO: POST items + shipping_address
    Note over AO: ⚠️ C2: Prices from client!<br/>Should fetch from DB
    Note over AO: ⚠️ H3: No stock check!
    AO->>DB: INSERT order with status=pending
    AO->>R: Create Razorpay order
    R-->>AO: razorpay_order_id
    AO-->>C: order_id + razorpay_order_id + key
    
    C->>U: Open Razorpay checkout
    U->>R: Complete payment
    R-->>C: payment_id + signature
    
    C->>VP: POST razorpay_order_id + payment_id + signature + order_id
    Note over VP: ⚠️ C1: No auth check!<br/>⚠️ C3: No user_id filter!
    VP->>VP: HMAC signature verify ✅
    VP->>DB: SELECT order WHERE id + razorpay_order_id
    Note over VP: ⚠️ M5: Race condition on status check
    VP->>DB: UPDATE order SET status=confirmed
    VP->>DB: RPC decrement_stock per item
    VP-->>C: success: true
```

---

## Implementation Plan

### Phase 1: Critical Security Fixes

| # | Task | Files to Modify | Priority |
|---|------|-----------------|----------|
| C1 | Add auth check to `/api/verify-payment` | [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts) | 🔴 Critical |
| C2 | Server-side price verification in `/api/orders` | [`app/api/orders/route.ts`](app/api/orders/route.ts) | 🔴 Critical |
| C3 | Add `user_id` ownership check in `/api/verify-payment` | [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts) | 🔴 Critical |
| C4 | Fix open redirect in `/auth/callback` | [`app/auth/callback/route.ts`](app/auth/callback/route.ts) | 🔴 Critical |

### Phase 2: High-Priority Security Hardening

| # | Task | Files to Modify | Priority |
|---|------|-----------------|----------|
| H1 | Implement rate limiting utility + apply to all API routes | New: `lib/rate-limit.ts`, all API routes | 🟠 High |
| H2 | Sanitize error responses in production | All API routes | 🟠 High |
| H3 | Add stock validation before order creation | [`app/api/orders/route.ts`](app/api/orders/route.ts) | 🟠 High |
| H4 | Add origin/referer validation for CSRF | New: `lib/csrf.ts`, all POST routes | 🟠 High |
| H5 | Add SRI hash to Razorpay script loading | [`app/checkout/page.tsx`](app/checkout/page.tsx) | 🟠 High |

### Phase 3: Medium-Priority Improvements

| # | Task | Files to Modify | Priority |
|---|------|-----------------|----------|
| M1 | Harden `/api/seed` — require SEED_SECRET, add rate limit | [`app/api/seed/route.ts`](app/api/seed/route.ts) | 🟡 Medium |
| M2 | Add request body size limits | All POST API routes | 🟡 Medium |
| M3 | Strengthen password policy | [`app/auth/login/LoginContent.tsx`](app/auth/login/LoginContent.tsx), [`app/auth/register/page.tsx`](app/auth/register/page.tsx) | 🟡 Medium |
| M4 | Add idempotency key to order creation | [`app/api/orders/route.ts`](app/api/orders/route.ts), [`app/checkout/page.tsx`](app/checkout/page.tsx) | 🟡 Medium |
| M5 | Atomic payment verification with DB-level lock | [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts) | 🟡 Medium |
| M6 | Add explicit HTTP method validation | All API routes | 🟡 Medium |

### Phase 4: Low-Priority / Hardening

| # | Task | Files to Modify | Priority |
|---|------|-----------------|----------|
| L1 | Implement security audit logging | New: `lib/audit-log.ts`, all API routes | 🟢 Low |
| L2 | Optimize Supabase server client with per-request caching | [`lib/supabase/server.ts`](lib/supabase/server.ts) | 🟢 Low |
| L3 | Tighten CSP — remove unsafe-eval, add nonce | [`next.config.mjs`](next.config.mjs) | 🟢 Low |
| L4 | Add rate limit headers to responses | All API routes | 🟢 Low |
| L5 | Remove version from health endpoint | [`app/api/health/route.ts`](app/api/health/route.ts) | 🟢 Low |
| L6 | Add cart price refresh mechanism | [`lib/store/cart.ts`](lib/store/cart.ts), [`lib/hooks/useCart.ts`](lib/hooks/useCart.ts) | 🟢 Low |

---

## What Is Already Done Well ✅

1. **HMAC verification with `crypto.timingSafeEqual`** — prevents timing attacks in [`app/api/verify-payment/route.ts`](app/api/verify-payment/route.ts:42)
2. **Zod schema validation** on all API inputs — prevents malformed data injection
3. **Security headers** in [`next.config.mjs`](next.config.mjs:14) — HSTS, X-Frame-Options, CSP, X-Content-Type-Options
4. **Service role key isolation** — `SUPABASE_SERVICE_ROLE_KEY` only used in server-side files
5. **`.env.local` in `.gitignore`** — secrets not committed to version control
6. **Middleware auth protection** — protected routes redirect unauthenticated users
7. **No `dangerouslySetInnerHTML`** or `eval()` usage found — no obvious XSS vectors in React code
8. **Admin client configured with `persistSession: false`** — no server-side session leakage
9. **Production block on seed endpoint** — prevents accidental production seeding
10. **Double-processing guard** in verify-payment — even though not atomic, it shows awareness

---

## New Files to Create

| File | Purpose |
|------|---------|
| `lib/rate-limit.ts` | Token bucket / sliding window rate limiter |
| `lib/csrf.ts` | Origin/referer validation utility |
| `lib/audit-log.ts` | Security event logging to Supabase |
| `lib/validate-redirect.ts` | Safe redirect path validation |

---

## Key Code Changes Summary

### `/api/orders/route.ts` — Biggest Changes
1. Fetch product prices from DB, ignore client-submitted `unit_price`
2. Validate stock availability before creating Razorpay order
3. Accept and check `idempotency_key`
4. Add rate limiting
5. Sanitize error responses in production
6. Add body size limit

### `/api/verify-payment/route.ts` — Biggest Changes
1. Add `createServerSupabaseClient()` + `getUser()` auth check
2. Add `.eq("user_id", user.id)` to order query
3. Use atomic `UPDATE ... WHERE status = 'pending'` pattern
4. Add rate limiting
5. Sanitize error responses

### `/auth/callback/route.ts` — Biggest Changes
1. Validate `redirect` parameter — must start with `/`, no `//`, no protocol
2. Use `validateRedirect()` utility

### `middleware.ts` — Additions
1. Add rate limiting for `/api/*` routes
2. Add request body size check for POST requests
3. Add origin validation header check

---

## Risk Assessment Matrix

| Issue | Likelihood | Impact | Risk Score |
|-------|-----------|--------|------------|
| C2: Price manipulation | High | Critical | 🔴 10/10 |
| C1: Unauthed verify-payment | Medium | Critical | 🔴 8/10 |
| C4: Open redirect | Medium | High | 🔴 7/10 |
| C3: Cross-user order access | Low | Critical | 🟠 6/10 |
| H1: No rate limiting | High | Medium | 🟠 7/10 |
| H2: Error detail leakage | Medium | Medium | 🟠 5/10 |
| H3: No stock validation | Medium | Medium | 🟠 5/10 |
| H5: No SRI on Razorpay | Low | Critical | 🟠 5/10 |
| H4: No CSRF protection | Low | High | 🟡 4/10 |
| M5: Race condition | Low | Medium | 🟡 3/10 |
| M3: Weak passwords | Medium | Low | 🟡 3/10 |
| M4: No idempotency | Medium | Low | 🟡 3/10 |
