import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";
import { z } from "zod";
import { rateLimitAsync, getClientIp, rateLimitHeaders, PAYMENT_RATE_LIMIT } from "@/lib/rate-limit";
import { validateOrigin } from "@/lib/csrf";
import { auditLog, auditLogSync, getRequestIp } from "@/lib/audit-log";

// Maximum request body size (2 KB)
const MAX_BODY_SIZE = 2_048;

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(128),
  // Accepted but not trusted — if present, it's used as a sanity check
  // (must match the resolved order). The authoritative lookup is by
  // razorpay_order_id + user_id so a forged client can't bind a payment
  // to someone else's order even with the signature in hand.
  order_id: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    // ── Rate limiting (H1) ──────────────────────────────────────────
    const ip = getClientIp(request);
    const rlResult = await rateLimitAsync(`payment:${ip}`, PAYMENT_RATE_LIMIT);
    const rlHeaders = rateLimitHeaders(rlResult);

    if (!rlResult.allowed) {
      auditLog({
        type: "rate_limited",
        ipAddress: ip,
        metadata: { endpoint: "/api/verify-payment", limit: PAYMENT_RATE_LIMIT.limit },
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
          endpoint: "/api/verify-payment",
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

    // ── Authentication (C1) ─────────────────────────────────────────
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

    const parsed = verifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten() },
        { status: 400, headers: rlHeaders }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_id: clientOrderId } =
      parsed.data;

    if (!process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json(
        { error: "Payment gateway misconfigured" },
        { status: 500, headers: rlHeaders }
      );
    }

    // ── Verify Razorpay HMAC signature ──────────────────────────────
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    // Use constant-time comparison to prevent timing attacks
    let sigValid = false;
    try {
      sigValid = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, "hex"),
        Buffer.from(razorpay_signature, "hex")
      );
    } catch {
      // Buffer lengths don't match — signature is invalid
      sigValid = false;
    }

    if (!sigValid) {
      // Synchronous log — invalid signatures are high-severity events that
      // we must capture even if the runtime freezes immediately after the
      // 400 response is sent.
      await auditLogSync({
        type: "payment_failed",
        userId: user.id,
        ipAddress: getRequestIp(request),
        metadata: {
          reason: "invalid_signature",
          order_id: clientOrderId,
          razorpay_order_id,
        },
      });
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400, headers: rlHeaders }
      );
    }

    const adminClient = createAdminClient();

    // ── Resolve the order from authoritative server-side state ──────
    // We look up by (razorpay_order_id, user_id) — never by the client-
    // submitted `order_id` alone. The client-supplied `order_id` is only
    // used as a sanity check below.
    const { data: order, error: fetchError } = await adminClient
      .from("orders")
      .select("id, status, items, user_id")
      .eq("razorpay_order_id", razorpay_order_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError || !order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404, headers: rlHeaders }
      );
    }

    // Sanity check: if the client volunteered an order_id, it should match
    // the order we resolved from Razorpay's id. Mismatch is suspicious enough
    // to refuse rather than silently use the server-resolved id.
    if (clientOrderId && clientOrderId !== order.id) {
      await auditLogSync({
        type: "payment_failed",
        userId: user.id,
        ipAddress: getRequestIp(request),
        metadata: {
          reason: "order_id_mismatch",
          client_order_id: clientOrderId,
          resolved_order_id: order.id,
          razorpay_order_id,
        },
      });
      return NextResponse.json(
        { error: "Order id mismatch" },
        { status: 400, headers: rlHeaders }
      );
    }

    const order_id = order.id;

    // ── Guard against double-processing ─────────────────────────────
    if (order.status === "confirmed") {
      return NextResponse.json(
        { success: true, order_id },
        { status: 200, headers: rlHeaders }
      );
    }

    // ── Atomic status update (M5) ───────────────────────────────────
    // Use UPDATE ... WHERE status = 'pending' to prevent race conditions.
    // Only the first request to match will actually update the row.
    const { data: updatedOrder, error: updateError } = await adminClient
      .from("orders")
      .update({
        status: "confirmed",
        razorpay_payment_id,
        razorpay_signature,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id)
      .eq("status", "pending") // Atomic guard: only update if still pending
      .select()
      .single();

    if (updateError || !updatedOrder) {
      // Either the order was already updated by a concurrent request,
      // or there was a genuine DB error
      if (!updateError) {
        // No error but no rows returned — likely already confirmed by another request
        return NextResponse.json(
          { success: true, order_id },
          { status: 200, headers: rlHeaders }
        );
      }
      // Sanitize DB error in production (H2)
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json(
          { error: "Failed to confirm order" },
          { status: 500, headers: rlHeaders }
        );
      }
      return NextResponse.json(
        { error: "Failed to confirm order", details: updateError.message },
        { status: 500, headers: rlHeaders }
      );
    }

    // ── Decrement stock for each item ───────────────────────────────
    if (order?.items && Array.isArray(order.items)) {
      const stockUpdates = (
        order.items as Array<{ product_id: string; quantity: number }>
      ).map((item) =>
        adminClient.rpc("decrement_stock", {
          p_product_id: item.product_id,
          p_quantity: item.quantity,
        })
      );
      const results = await Promise.allSettled(stockUpdates);
      for (const result of results) {
        if (result.status === "rejected") {
          auditLog({
            type: "stock_decrement_failed",
            userId: user.id,
            ipAddress: getRequestIp(request),
            metadata: {
              order_id,
              error:
                result.reason instanceof Error
                  ? result.reason.message
                  : String(result.reason),
            },
          });
        }
      }
    }

    // ── Audit log ───────────────────────────────────────────────────
    auditLog({
      type: "payment_verified",
      userId: user.id,
      ipAddress: getRequestIp(request),
      metadata: {
        order_id,
        razorpay_order_id,
        razorpay_payment_id,
      },
    });

    return NextResponse.json(
      { success: true, order_id },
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
