import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import OrderConfirmationContent from "./OrderConfirmationContent";

export const metadata: Metadata = {
  title: "Order Confirmed | Grablt",
  description: "Your order has been placed successfully.",
};

// UUID v4 shape — cheap rejection of obvious junk before hitting the DB.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: { order_id?: string };
}) {
  const orderId = searchParams.order_id?.trim();

  if (!orderId || !UUID_RE.test(orderId)) {
    notFound();
  }

  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // The user must be signed in — anonymous viewing of confirmations is disallowed.
  if (!user) {
    redirect(`/auth/login?redirect=/order-confirmation?order_id=${orderId}`);
  }

  // Verify ownership. RLS on `orders` should already restrict this query to the
  // current user, but we double-check defensively in case policies are loosened.
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, user_id")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !order) {
    notFound();
  }

  return <OrderConfirmationContent orderId={order.id} />;
}
