---
inclusion: always
---

# Security Rules (always enforced)

These rules apply to every edit, refactor, and new file in this project.
Violating any rule below should be flagged and fixed before the change ships.

## 1. Secrets & environment variables

- API keys, tokens, DB URLs, and private config live in `.env*` files only.
- `.env`, `.env.local`, and `.env.*.local` MUST be in `.gitignore`. `.env.example` and `.env.local.example` are tracked with empty values only.
- Frontend code MUST NOT contain raw secret values. No `const API_KEY = "sk-..."` in client-side files.
- For Next.js: only variables prefixed with `NEXT_PUBLIC_` are exposed to the browser, and those MUST never be secret keys (Supabase anon key is OK; service-role key is not).
- Backend secrets are accessed via `process.env.VAR_NAME` only and MUST NOT be returned in API responses.
- When a secret must be used client-side (e.g. Stripe / Razorpay publishable key), add a comment explaining it is intentionally public.

```ts
// ✅ correct
const adminClient = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);
// ❌ wrong — never inline a real key
const adminClient = createClient(url, "eyJhbGc...");
```

## 2. Rate limiting

- Auth (login / register / password reset): **5 req / 15 min per IP**. We expose `/api/auth/throttle` as a pre-flight check the auth pages call before invoking Supabase; Supabase's own limiter is the authoritative defense.
- General API: **60 req / min per IP** (`API_RATE_LIMIT`).
- Order creation: **5 req / min** (`ORDER_RATE_LIMIT`).
- Payment verification: **10 req / min** (`PAYMENT_RATE_LIMIT`).
- File uploads: **5 req / min**.
- Always return `429 Too Many Requests` with a `Retry-After` header when limits hit.
- Use `rateLimitAsync` from `lib/rate-limit.ts` on payment-critical routes — it transparently uses Upstash Redis when `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` are set, falling back to in-memory otherwise.

## 3. Input validation & sanitization

- ALL request bodies validated with Zod via `safeParse` — never trust the client.
- String fields have a `max(...)` length. Numeric fields have `min`/`max` bounds.
- For ILIKE search input, use `sanitizeIlike` / `sanitizeOrFilter` from `lib/sanitize-search.ts` (strips `%`, `_`, `\`, and PostgREST list separators, caps to 100 chars).
- For redirect query params, use `validateRedirect` from `lib/validate-redirect.ts` (enforces same-origin path prefix whitelist).
- Reject invalid input with `400 Bad Request` and a sanitized error message.

## 4. Authentication & authorization

- Supabase Auth is the source of truth. Never roll custom password hashing.
- Password rules: `min 8`, max 128, at least one lowercase / uppercase / digit (see `app/auth/register/page.tsx`).
- Verify both identity AND ownership on every request:
  ```ts
  const order = await db.from("orders")
    .select("...")
    .eq("id", orderId)
    .eq("user_id", user.id) // ← ownership check is non-negotiable
    .maybeSingle();
  ```
- Admin routes use `requireAdmin` (API) or `requireAdminPage` (server components). Both consult `profiles.role` via the service-role client so RLS misconfiguration can't bypass the check.
- OAuth `redirectTo` URL MUST be derived via `getAppOrigin()` from `lib/auth/get-app-origin.ts`, never bare `window.location.origin`.

## 5. SQL & database

- Use the Supabase client query builder. Never construct queries via string concatenation with user data.
- Service-role client (`createAdminClient`) bypasses RLS — only use in API routes / server actions, never in client components.
- Anon/server-component client respects RLS. Policies in `supabase/migrations/0000_init.sql` are the source of truth.
- Sanitize ALL user input before any database write.
- NEVER return raw Postgres error messages to clients. Log server-side, return generic message.

```ts
if (error) {
  console.error("[admin/products PATCH]", error);
  return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
}
```

## 6. CORS

- We do not configure CORS — Next.js default is same-origin only.
- If a future API endpoint requires cross-origin access, explicitly whitelist origins (no wildcards), restrict methods, and only set `credentials: true` if absolutely required.

## 7. HTTP security headers

Configured in `next.config.mjs`:

- `Content-Security-Policy` (restrict script/style/img/connect/frame sources, no `frame-ancestors`)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

`'unsafe-eval'` is allowed in `script-src` because Razorpay's checkout.js requires it. This is documented as an accepted trade-off; remove when Razorpay ships an SRI-friendly build.

## 8. File uploads

We don't currently accept file uploads from the browser. If we add them:

- Validate MIME type AND extension on the server. Never trust the client.
- 5 MB cap for images, 25 MB for documents.
- Store in a Supabase Storage bucket — never on the web server's local filesystem.
- Rename to a UUID before storing. Original filename goes only in metadata.
- Set the bucket so files are not served with executable permissions.

## 9. Error handling & logging

- Generic message to the client (`"Internal server error"`, `"Failed to update product"`).
- Full context to `console.error` server-side: timestamp is added by the host, log includes route + sanitized input + the original error.
- Use `auditLog` (fire-and-forget) for routine events, `auditLogSync` (awaited) for high-severity events like signature mismatches.
- Use the right status code: `400` for validation failures, `401` for missing auth, `403` for forbidden, `404` for not-found / unauthorized resource, `429` for rate-limit, `500` for server faults.

## 10. Dependency security

- Run `npm audit` after every `npm install`. Resolve high/critical issues before merging.
- Pin versions via `package-lock.json` (committed).
- Reject packages with no updates in 24+ months unless they're a stable foundational lib.
- Do not install packages with suspicious install scripts without reviewing `postinstall`.

## 11. XSS prevention

- Do not use `dangerouslySetInnerHTML` unless the content is a static module-level string with no user input. Document the rationale in a comment.
- Forbidden: `eval()`, `new Function()`, `innerHTML = userInput`.
- Avoid inline `<script>` tags except for the theme-init script in `app/layout.tsx` (intentional FOUC fix).

## 12. Pre-deploy gate

Before any production deploy, confirm:

- [ ] `.env*` files are not committed (`.gitignore` covers them — verified)
- [ ] All secrets configured in the hosting platform
- [ ] `NODE_ENV=production` set
- [ ] HTTPS enforced (HSTS header + platform config)
- [ ] Rate limiting active on `/api/orders`, `/api/verify-payment`, `/api/auth/throttle`, `/api/admin/*`
- [ ] CORS not exposing wildcards
- [ ] `/api/seed` returns 403 in production
- [ ] Database has the `0000_init.sql` migration applied (RLS, `decrement_stock` RPC, `idempotency_key` unique constraint)
- [ ] `npm audit --omit=dev` shows no unaddressed issues

## File-level reference

| Concern | File |
|---|---|
| Secrets template | `.env.local.example` |
| Rate limiter (in-memory + Upstash) | `lib/rate-limit.ts` |
| CSRF / origin check | `lib/csrf.ts` |
| Audit log | `lib/audit-log.ts` |
| Search sanitizer | `lib/sanitize-search.ts` |
| Redirect validator | `lib/validate-redirect.ts` |
| Auth throttle (browser → server pre-flight) | `lib/auth/check-throttle.ts` + `app/api/auth/throttle/route.ts` |
| Origin helper for OAuth | `lib/auth/get-app-origin.ts` |
| Admin guard (API) | `lib/auth/require-admin.ts` |
| Admin guard (server component) | `lib/auth/require-admin-page.ts` |
| Schema + RLS + RPCs | `supabase/migrations/0000_init.sql` |
| Security headers + CSP | `next.config.mjs` |
