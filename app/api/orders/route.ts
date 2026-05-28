import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { rateLimitAsync, getClientIp, rateLimitHeaders, ORDER_RATE_LIMIT } from "@/lib/rate-limit";
import { validateOrigin } from "@/lib/csrf";
import { auditLog, getRequestIp } from "@/lib/audit-log";

// Maximum request body size (10 KB)
const MAX_BODY_SIZE = 10_240;

const createOrderSchema = z.object({
  items: z.array(
    z.object({
      product_id: z.string().uuid(),
      product_name: z.string().min(1).max(255),
      product_image: z.string().optional(),
      quantity: z.number().int().positive().max(100),
      // unit_price is accepted from client but NOT trusted —
      // the server fetches the real price from the database
      unit_price: z.number().positive().optional(),
      variant: z
        .object({
          size: z.string().max(50).optional(),
          color: z.string().max(50).optional(),
          material: z.string().max(100).optional(),
          stock: z.number().optional(),
        })
        .optional(),
    })
  ).min(1).max(50),
  shipping_address: z.object({
    full_name: z.string().min(2).max(100),
    phone: z.string().min(10).max(15),
    address_line1: z.string().min(5).max(200),
    address_line2: z.string().max(200).optional(),
    city: z.string().min(2).max(100),
    state: z.string().min(2).max(100),
    postal_code: z.string().min(5).max(10),
    country: z.string().default("India"),
  }),
  // Idempotency key to prevent duplicate orders (M4)
  idempotency_key: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    // ── Rate limiting (H1) ──────────────────────────────────────────
    const ip = getClientIp(request);
    const rlResult = await rateLimitAsync(`order:${ip}`, ORDER_RATE_LIMIT);
    const rlHeaders = rateLimitHeaders(rlResult);

    if (!rlResult.allowed) {
      auditLog({
        type: "rate_limited",
        ipAddress: ip,
        metadata: { endpoint: "/api/orders", limit: ORDER_RATE_LIMIT.limit },
      });
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: rlHeaders }
      );
    }

    // ── CSRF / Origin validation (H4) ───────────────────────────────
    if (!validateOrigin(request)) {
      auditLog({
        type: "csrf_rejected",
        ipAddress: ip,
        metadata: {
          endpoint: "/api/orders",
          origin: request.headers.get("origin"),
          referer: request.headers.get("referer"),
        },
      });
      return NextResponse.json(
        { error: "Request origin validation failed" },
        { status: 403, headers: rlHeaders }
      );
    }

    // ── Body size limit (M2) ────────────────────────────────────────
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_BODY_SIZE) {
      return NextResponse.json(
        { error: "Request body too large" },
        { status: 413, headers: rlHeaders }
      );
    }

    // ── Authentication ──────────────────────────────────────────────
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: rlHeaders }
      );
    }

    // ── Parse & validate request body ───────────────────────────────
    let body: unknown;
    try {
      const rawBody = await request.text();
      if (rawBody.length > MAX_BODY_SIZE) {
        return NextResponse.json(
          { error: "Request body too large" },
          { status: 413, headers: rlHeaders }
        );
      }
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400, headers: rlHeaders }
      );
    }

    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid data", details: parsed.error.flatten() },
        { status: 400, headers: rlHeaders }
      );
    }

    const { items, shipping_address, idempotency_key } = parsed.data;

    // ── Idempotency check (M4) ──────────────────────────────────────
    const adminClient = createAdminClient();

    if (idempotency_key) {
      const { data: existingOrder } = await adminClient
        .from("orders")
        .select("id, status, razorpay_order_id")
        .eq("idempotency_key", idempotency_key)
        .eq("user_id", user.id)
        .single();

      if (existingOrder) {
        // Return the existing order instead of creating a duplicate
        return NextResponse.json(
          {
            order_id: existingOrder.id,
            razorpay_order_id: existingOrder.razorpay_order_id,
            razorpay_key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
            message: "Order already exists",
          },
          { status: 200, headers: rlHeaders }
        );
      }
    }

    // ── Server-side price verification (C2) ─────────────────────────
    // Fetch actual product prices from the database — NEVER trust client prices
    const productIds = items.map((item) => item.product_id);
    const { data: products, error: productFetchError } = await adminClient
      .from("products")
      .select("id, name, price, stock_quantity, is_active, variants")
      .in("id", productIds);

    if (productFetchError || !products) {
      return NextResponse.json(
        { error: "Failed to verify product prices" },
        { status: 500, headers: rlHeaders }
      );
    }

    // Build a lookup map of product_id → product
    const productMap = new Map(products.map((p) => [p.id, p]));

    // Verify each item and compute server-side total
    const verifiedItems = [];
    let total_amount = 0;

    for (const item of items) {
      const product = productMap.get(item.product_id);

      if (!product) {
        return NextResponse.json(
          { error: `Product not found: ${item.product_id}` },
          { status: 400, headers: rlHeaders }
        );
      }

      if (!product.is_active) {
        return NextResponse.json(
          { error: `Product is no longer available: ${product.name}` },
          { status: 400, headers: rlHeaders }
        );
      }

      // ── Stock validation (H3) ────────────────────────────────────
      if (item.quantity > product.stock_quantity) {
        auditLog({
          type: "stock_unavailable",
          userId: user.id,
          ipAddress: getRequestIp(request),
          metadata: {
            product_id: item.product_id,
            requested: item.quantity,
            available: product.stock_quantity,
          },
        });
        return NextResponse.json(
          {
            error: `Insufficient stock for "${product.name}". Available: ${product.stock_quantity}`,
          },
          { status: 400, headers: rlHeaders }
        );
      }

      // Use the SERVER-SIDE price, not the client-submitted one
      const serverPrice = product.price;

      // Log price mismatch attempts
      if (item.unit_price !== undefined && item.unit_price !== serverPrice) {
        auditLog({
          type: "price_mismatch",
          userId: user.id,
          ipAddress: getRequestIp(request),
          metadata: {
            product_id: item.product_id,
            client_price: item.unit_price,
            server_price: serverPrice,
          },
        });
      }

      verifiedItems.push({
        product_id: item.product_id,
        product_name: product.name,
        product_image: item.product_image,
        quantity: item.quantity,
        unit_price: serverPrice, // Always use server price
        variant: item.variant,
      });

      total_amount += serverPrice * item.quantity;
    }

    // ── Razorpay configuration check ────────────────────────────────
    if (!process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        { error: "Payment gateway not configured" },
        { status: 500, headers: rlHeaders }
      );
    }

    // ── Create Razorpay order ───────────────────────────────────────
    const razorpayResponse = await fetch(
      "https://api.razorpay.com/v1/orders",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(
            `${process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
          ).toString("base64")}`,
        },
        body: JSON.stringify({
          amount: Math.round(total_amount * 100), // paise
          currency: "INR",
          receipt: `order_${Date.now()}`,
        }),
      }
    );

    if (!razorpayResponse.ok) {
      // Sanitize error — don't forward Razorpay details to client (H2)
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Failed to create payment order" },
          { status: 502, headers: rlHeaders }
        );
      }
      const err = await razorpayResponse.json();
      return NextResponse.json(
        { error: "Failed to create payment order", details: err },
        { status: 502, headers: rlHeaders }
      );
    }

    const razorpayOrder = await razorpayResponse.json();

    // ── Save order in database ──────────────────────────────────────
    const insertData: Record<string, unknown> = {
      user_id: user.id,
      status: "pending",
      total_amount,
      currency: "INR",
      shipping_address,
      items: verifiedItems,
      razorpay_order_id: razorpayOrder.id,
    };

    if (idempotency_key) {
      insertData.idempotency_key = idempotency_key;
    }

    const { data: order, error: dbError } = await adminClient
      .from("orders")
      .insert(insertData)
      .select()
      .single();

    if (dbError) {
      // Idempotency unique-violation — a concurrent retry won the race.
      // Return the existing order so the client sees a successful response.
      // 23505 = unique_violation in Postgres.
      if (
        dbError.code === "23505" &&
        idempotency_key &&
        typeof dbError.message === "string" &&
        dbError.message.includes("idempotency")
      ) {
        const { data: existing } = await adminClient
          .from("orders")
          .select("id, razorpay_order_id, total_amount")
          .eq("idempotency_key", idempotency_key)
          .eq("user_id", user.id)
          .maybeSingle();

        if (existing) {
          return NextResponse.json(
            {
              order_id: existing.id,
              razorpay_order_id: existing.razorpay_order_id,
              razorpay_key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
              amount: Math.round(Number(existing.total_amount) * 100),
              currency: "INR",
              message: "Order already exists",
            },
            { status: 200, headers: rlHeaders }
          );
        }
      }

      // Sanitize DB error details in production (H2)
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Failed to create order" },
          { status: 500, headers: rlHeaders }
        );
      }
      return NextResponse.json(
        { error: "Failed to create order", details: dbError.message },
        { status: 500, headers: rlHeaders }
      );
    }

    // ── Audit log ───────────────────────────────────────────────────
    auditLog({
      type: "order_created",
      userId: user.id,
      ipAddress: getRequestIp(request),
      metadata: {
        order_id: order.id,
        total_amount,
        item_count: verifiedItems.length,
        razorpay_order_id: razorpayOrder.id,
      },
    });

    return NextResponse.json(
      {
        order_id: order.id,
        razorpay_order_id: razorpayOrder.id,
        razorpay_key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
      { status: 200, headers: rlHeaders }
    );
  } catch (err) {
    // Sanitize error details in production (H2)
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Internal server error", details: message },
      { status: 500 }
    );
  }
}
