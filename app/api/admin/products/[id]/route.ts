import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit, getClientIp, rateLimitHeaders, API_RATE_LIMIT } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/auth/require-admin";
import { validateOrigin } from "@/lib/csrf";
import { auditLog, getRequestIp } from "@/lib/audit-log";

interface Params {
  params: { id: string };
}

/**
 * Reject cross-origin requests on mutating handlers as a CSRF defense in depth.
 * Returns the 403 response on failure, or `null` to proceed.
 */
function rejectCrossOrigin(
  request: Request,
  userId: string,
  endpoint: string,
  method: string
): NextResponse | null {
  if (validateOrigin(request)) return null;
  auditLog({
    type: "csrf_rejected",
    userId,
    ipAddress: getRequestIp(request),
    metadata: {
      endpoint,
      method,
      origin: request.headers.get("origin"),
      referer: request.headers.get("referer"),
    },
  });
  return NextResponse.json(
    { error: "Request origin validation failed" },
    { status: 403 }
  );
}

export async function GET(request: Request, { params }: Params) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const ip = getClientIp(request);
  const rlResult = rateLimit(`admin:${ip}`, API_RATE_LIMIT);
  if (!rlResult.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rlResult) }
    );
  }

  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("products")
    .select("*")
    .eq("id", params.id)
    .single();

  if (error) {
    // Don't leak Postgres error text (it can include schema info) to the
    // client. Log it server-side and return a generic message.
    console.error("[admin/products GET]", error);
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ product: data });
}

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const csrf = rejectCrossOrigin(
    request,
    guard.userId,
    `/api/admin/products/${params.id}`,
    "PATCH"
  );
  if (csrf) return csrf;

  const ip = getClientIp(request);
  const rlResult = rateLimit(`admin:${ip}`, API_RATE_LIMIT);
  if (!rlResult.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rlResult) }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;

    // Only allow updating these columns. Anything else is silently ignored.
    const allowed = [
      "name",
      "slug",
      "description",
      "price",
      "compare_at_price",
      "category",
      "tags",
      "images",
      "variants",
      "stock_quantity",
      "is_active",
      "metadata",
    ] as const;

    // Build a partial update payload — only include keys actually present in the body.
    // This is what makes inline ops (e.g. just toggling `is_active`) safe; previously
    // any field not present in the request was overwritten with `undefined` (= NULL).
    const update: Record<string, unknown> = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(body, key)) {
        update[key] = body[key];
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json(
        { error: "No updatable fields provided" },
        { status: 400 }
      );
    }

    update.updated_at = new Date().toISOString();

    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from("products")
      .update(update)
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      console.error("[admin/products PATCH]", error);
      return NextResponse.json(
        { error: "Failed to update product" },
        { status: 500 }
      );
    }

    return NextResponse.json({ product: data });
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  const csrf = rejectCrossOrigin(
    request,
    guard.userId,
    `/api/admin/products/${params.id}`,
    "DELETE"
  );
  if (csrf) return csrf;

  const ip = getClientIp(request);
  const rlResult = rateLimit(`admin:${ip}`, API_RATE_LIMIT);
  if (!rlResult.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rlResult) }
    );
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient.from("products").delete().eq("id", params.id);

  if (error) {
    console.error("[admin/products DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete product" },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
