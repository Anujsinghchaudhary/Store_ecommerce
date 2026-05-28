import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit, getClientIp, rateLimitHeaders, API_RATE_LIMIT } from "@/lib/rate-limit";
import { requireAdmin } from "@/lib/auth/require-admin";
import { validateOrigin } from "@/lib/csrf";
import { auditLog, getRequestIp } from "@/lib/audit-log";

export async function POST(request: Request) {
  const guard = await requireAdmin(request);
  if (!guard.ok) return guard.response;

  // Defense-in-depth: even though the admin guard establishes identity,
  // require a same-origin request so a CSRF (or accidental cross-origin
  // POST from a browser tab) cannot trigger product creation.
  if (!validateOrigin(request)) {
    auditLog({
      type: "csrf_rejected",
      userId: guard.userId,
      ipAddress: getRequestIp(request),
      metadata: {
        endpoint: "/api/admin/products",
        method: "POST",
        origin: request.headers.get("origin"),
        referer: request.headers.get("referer"),
      },
    });
    return NextResponse.json(
      { error: "Request origin validation failed" },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rlResult = rateLimit(`admin:${ip}`, API_RATE_LIMIT);
  if (!rlResult.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: rateLimitHeaders(rlResult) }
    );
  }

  try {
    const body = await request.json();

    // Validate required fields
    if (!body.name || !body.slug || typeof body.price !== "number") {
      return NextResponse.json(
        { error: "Missing required fields: name, slug, price" },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from("products")
      .insert({
        name: body.name,
        slug: body.slug,
        description: body.description || null,
        price: body.price,
        compare_at_price: body.compare_at_price || null,
        category: body.category || "uncategorized",
        tags: body.tags || [],
        images: body.images || [],
        variants: body.variants || [],
        stock_quantity: body.stock_quantity ?? 0,
        is_active: body.is_active ?? true,
        metadata: body.metadata || {},
      })
      .select()
      .single();

    if (error) {
      console.error("[admin/products POST]", error);
      return NextResponse.json(
        { error: "Failed to create product" },
        { status: 500 }
      );
    }

    return NextResponse.json({ product: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
