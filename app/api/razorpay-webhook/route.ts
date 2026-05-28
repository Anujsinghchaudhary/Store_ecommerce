import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";
import { auditLog, auditLogSync } from "@/lib/audit-log";

/**
 * Razorpay webhook handler — POST /api/razorpay-webhook
 *
 * This is the canonical source of truth for payment confirmation. The client-
 * side verify-payment flow is a UX accelerator; this webhook is the fallback
 * that guarantees orders are confirmed even if the browser dies mid-checkout.
 *
 * Setup:
 *   1. Add RAZORPAY_WEBHOOK_SECRET to your env vars (get it from Razorpay Dashboard
 *      > Settings > Webhooks > show secret).
 *   2. Register this URL in Razorpay Dashboard: https://<your-domain>/api/razorpay-webhook
 *   3. Enable the `payment.captured` event.
 */

const MAX_BODY_SIZE = 64_000; // 64 KB — Razorpay payloads are small

export async function POST(request: Request) {
    // ── Body size guard ──────────────────────────────────────────────
    const contentLength = request.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_BODY_SIZE) {
        return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    // ── Read raw body for signature verification ────────────────────
    let rawBody: string;
    try {
        rawBody = await request.text();
        if (rawBody.length > MAX_BODY_SIZE) {
            return NextResponse.json({ error: "Payload too large" }, { status: 413 });
        }
    } catch {
        return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }

    // ── Verify webhook signature ────────────────────────────────────
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
        console.error("[razorpay-webhook] RAZORPAY_WEBHOOK_SECRET is not configured");
        return NextResponse.json({ error: "Not configured" }, { status: 500 });
    }

    const signature = request.headers.get("x-razorpay-signature");
    if (!signature) {
        auditLog({
            type: "webhook_missing_signature",
            metadata: { endpoint: "/api/razorpay-webhook" },
        });
        return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");

    let sigValid = false;
    try {
        sigValid = crypto.timingSafeEqual(
            Buffer.from(expectedSignature, "hex"),
            Buffer.from(signature, "hex")
        );
    } catch {
        sigValid = false;
    }

    if (!sigValid) {
        await auditLogSync({
            type: "webhook_invalid_signature",
            metadata: { endpoint: "/api/razorpay-webhook" },
        });
        return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
    }

    // ── Parse payload ───────────────────────────────────────────────
    let payload: Record<string, unknown>;
    try {
        payload = JSON.parse(rawBody);
    } catch {
        return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const event = payload.event as string | undefined;
    if (event !== "payment.captured") {
        // We only act on payment.captured; other events are acknowledged but ignored.
        return NextResponse.json({ status: "ignored", event });
    }

    const payment = (payload.payload as Record<string, unknown> | undefined)
        ?.payment as Record<string, unknown> | undefined;
    const paymentEntity = payment?.entity as Record<string, unknown> | undefined;

    if (!paymentEntity) {
        return NextResponse.json({ error: "Invalid payload structure" }, { status: 400 });
    }

    const razorpayOrderId = paymentEntity.order_id as string | undefined;
    const razorpayPaymentId = paymentEntity.id as string | undefined;

    if (!razorpayOrderId || !razorpayPaymentId) {
        return NextResponse.json({ error: "Missing order/payment id" }, { status: 400 });
    }

    // ── Confirm the order ───────────────────────────────────────────
    const adminClient = createAdminClient();

    // Atomic update: only confirm if still pending (same pattern as verify-payment)
    const { data: order, error: updateError } = await adminClient
        .from("orders")
        .update({
            status: "confirmed",
            razorpay_payment_id: razorpayPaymentId,
            updated_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", razorpayOrderId)
        .eq("status", "pending")
        .select("id, items")
        .single();

    if (updateError || !order) {
        // Order may already be confirmed (idempotent — that's fine)
        auditLog({
            type: "webhook_order_update_failed",
            metadata: {
                razorpay_order_id: razorpayOrderId,
                razorpay_payment_id: razorpayPaymentId,
                error: updateError?.message ?? "no_rows",
            },
        });
        return NextResponse.json({ status: "already_processed" }, { status: 200 });
    }

    // ── Decrement stock ─────────────────────────────────────────────
    if (order.items && Array.isArray(order.items)) {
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
                    metadata: {
                        order_id: order.id,
                        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
                    },
                });
            }
        }
    }

    auditLog({
        type: "webhook_payment_confirmed",
        metadata: {
            order_id: order.id,
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
        },
    });

    return NextResponse.json({ status: "ok" });
}
