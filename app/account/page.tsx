import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AccountClient from "./AccountClient";

export const metadata = {
  title: "My Account | Grablt",
  description: "Manage your Grablt account, view orders, and update your profile.",
};

export default async function AccountPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login?redirect=/account");
  }

  // Profile is small and used in full — `*` is fine here, but project
  // explicit columns so a future schema addition (private fields, tokens)
  // doesn't accidentally leak to the client.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, avatar_url, role, created_at, updated_at")
    .eq("id", user.id)
    .single();

  // Capped at 20 most recent orders; "load more" pagination is a deferred follow-up.
  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, user_id, status, total_amount, currency, shipping_address, items, razorpay_order_id, razorpay_payment_id, razorpay_signature, created_at, updated_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <AccountClient
      user={user}
      profile={profile}
      orders={orders || []}
    />
  );
}
