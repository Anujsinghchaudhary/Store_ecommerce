-- =============================================================================
-- 0000_init.sql — Grablt baseline schema
--
-- Captures the schema the application code already assumes:
--   * profiles  — auth.users mirror with role
--   * products  — catalogue
--   * orders    — checkout state machine
--   * security_events — audit log sink
-- Plus the `decrement_stock` RPC called from /api/verify-payment and
-- /api/razorpay-webhook, the unique idempotency-key constraint, and RLS.
--
-- Idempotent — every CREATE uses IF NOT EXISTS / OR REPLACE so re-running
-- this file against an existing database is safe.
-- =============================================================================

-- Required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- gen_random_uuid()

-- ── profiles ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
    id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name   text,
    phone       text,
    avatar_url  text,
    role        text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

-- ── products ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.products (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name              text NOT NULL,
    slug              text NOT NULL UNIQUE,
    description       text,
    price             numeric(12, 2) NOT NULL CHECK (price >= 0),
    compare_at_price  numeric(12, 2) CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
    category          text NOT NULL DEFAULT 'uncategorized',
    tags              text[] NOT NULL DEFAULT ARRAY[]::text[],
    images            text[] NOT NULL DEFAULT ARRAY[]::text[],
    variants          jsonb  NOT NULL DEFAULT '[]'::jsonb,
    stock_quantity    integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    is_active         boolean NOT NULL DEFAULT true,
    metadata          jsonb  NOT NULL DEFAULT '{}'::jsonb,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_active_created_idx
    ON public.products (is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS products_category_idx
    ON public.products (category);

-- Optional: trigram index for ILIKE name search. Only created if pg_trgm
-- is available in the cluster (Supabase enables it on every project, but
-- self-hosted Postgres may not). A `pg_trgm` index dramatically speeds up
-- the leading-wildcard ILIKE queries used by /shop and /admin/products.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm'
    ) THEN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname  = 'products_name_trgm_idx'
        ) THEN
            CREATE INDEX products_name_trgm_idx
                ON public.products USING GIN (name gin_trgm_ops);
        END IF;
    END IF;
END $$;

-- ── orders ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orders (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status              text NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')
    ),
    total_amount        numeric(12, 2) NOT NULL CHECK (total_amount >= 0),
    currency            text NOT NULL DEFAULT 'INR',
    shipping_address    jsonb NOT NULL,
    items               jsonb NOT NULL,
    razorpay_order_id   text,
    razorpay_payment_id text,
    razorpay_signature  text,
    idempotency_key     uuid,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Idempotency: a single (user, key) pair must map to at most one order so
-- concurrent retries from the same browser collapse to the same row.
CREATE UNIQUE INDEX IF NOT EXISTS orders_user_idempotency_uniq
    ON public.orders (user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS orders_user_created_idx
    ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_razorpay_order_idx
    ON public.orders (razorpay_order_id)
    WHERE razorpay_order_id IS NOT NULL;

-- ── security_events ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.security_events (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type        text NOT NULL,
    user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    ip_address  text,
    metadata    jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS security_events_type_created_idx
    ON public.security_events (type, created_at DESC);
CREATE INDEX IF NOT EXISTS security_events_user_idx
    ON public.security_events (user_id)
    WHERE user_id IS NOT NULL;

-- ── decrement_stock RPC ─────────────────────────────────────────────────────
-- Called from /api/verify-payment and /api/razorpay-webhook after a successful
-- payment. Returns the new stock quantity (or NULL if the product was missing).
-- Atomic via SECURITY DEFINER + an explicit CHECK that prevents going below zero.
CREATE OR REPLACE FUNCTION public.decrement_stock(
    p_product_id uuid,
    p_quantity   integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_new_stock integer;
BEGIN
    IF p_quantity IS NULL OR p_quantity <= 0 THEN
        RAISE EXCEPTION 'p_quantity must be a positive integer'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.products
    SET stock_quantity = stock_quantity - p_quantity,
        updated_at = now()
    WHERE id = p_product_id
      AND stock_quantity >= p_quantity
    RETURNING stock_quantity INTO v_new_stock;

    -- v_new_stock is NULL when the row didn't exist OR when stock would go
    -- negative. We don't raise here so callers can tolerate already-OOS items
    -- (audit-logged at the call site instead).
    RETURN v_new_stock;
END;
$$;

REVOKE ALL ON FUNCTION public.decrement_stock(uuid, integer) FROM PUBLIC;
-- Service role uses it from server routes; authenticated/anon should never call it.

-- ── updated_at trigger ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'profiles_set_updated_at'
    ) THEN
        CREATE TRIGGER profiles_set_updated_at
            BEFORE UPDATE ON public.profiles
            FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'products_set_updated_at'
    ) THEN
        CREATE TRIGGER products_set_updated_at
            BEFORE UPDATE ON public.products
            FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'orders_set_updated_at'
    ) THEN
        CREATE TRIGGER orders_set_updated_at
            BEFORE UPDATE ON public.orders
            FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
    END IF;
END $$;

-- ── auth.users → profiles trigger ───────────────────────────────────────────
-- New signups get a `profiles` row automatically with role = 'user'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NULL)
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
    ) THEN
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
    END IF;
END $$;

-- =============================================================================
-- Row Level Security
--
-- The application reads from Supabase using two clients:
--   * Anon / authenticated browser → `createServerSupabaseClient` (RLS active)
--   * Service role from API routes → `createAdminClient` (RLS bypassed)
--
-- Policies below are written so the browser client can never see another user's
-- order, profile, or security event, and can only mutate its own profile.
-- =============================================================================

ALTER TABLE public.profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

-- profiles: a user can read and update only their own row
DROP POLICY IF EXISTS "profiles select own"   ON public.profiles;
DROP POLICY IF EXISTS "profiles update own"   ON public.profiles;
CREATE POLICY "profiles select own"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);
CREATE POLICY "profiles update own"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- products: anyone (including anon) can read active products
DROP POLICY IF EXISTS "products select active" ON public.products;
CREATE POLICY "products select active"
    ON public.products FOR SELECT
    USING (is_active = true);
-- Writes are intentionally not exposed via RLS — admin routes use the service
-- role client and run their own `requireAdmin` check.

-- orders: a user can only see their own orders
DROP POLICY IF EXISTS "orders select own" ON public.orders;
CREATE POLICY "orders select own"
    ON public.orders FOR SELECT
    USING (auth.uid() = user_id);
-- Inserts/updates go through the service role client in /api/orders and
-- /api/verify-payment, which run their own ownership checks.

-- security_events: write-only from server, no select for non-admin
DROP POLICY IF EXISTS "security_events admin select" ON public.security_events;
CREATE POLICY "security_events admin select"
    ON public.security_events FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'admin'
        )
    );
