"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { User as UserIcon, Package, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import type { Profile, Order } from "@/lib/types";
import { formatPrice } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

interface AccountClientProps {
  user: User;
  profile: Profile | null;
  orders: Order[];
}

export default function AccountClient({ user, profile, orders }: AccountClientProps) {
  const [activeTab, setActiveTab] = useState<"profile" | "orders">("profile");
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const statusColor: Record<string, string> = {
    pending: "text-text-secondary bg-surface-100",
    confirmed: "text-blue-400 bg-blue-400/10",
    processing: "text-accent bg-accent/10",
    shipped: "text-purple-400 bg-purple-400/10",
    delivered: "text-green-400 bg-green-400/10",
    cancelled: "text-red-400 bg-red-400/10",
    refunded: "text-red-400 bg-red-400/10",
  };

  return (
    <div className="min-h-screen pt-32 pb-16">
      <div className="container mx-auto px-6 max-w-6xl">
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <h1 className="font-serif text-4xl md:text-5xl text-text mb-4">My Profile</h1>
          <p className="font-sans text-text-secondary">
            Welcome back, {profile?.full_name || user.email}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-12">
          {/* Sidebar Nav */}
          <div className="lg:col-span-1">
            <div className="flex flex-col space-y-2">
              <button
                onClick={() => setActiveTab("profile")}
                className={cn(
                  "w-full flex items-center justify-between px-6 py-4 font-sans text-sm transition-all border-l-2",
                  activeTab === "profile"
                    ? "border-accent bg-surface-100 text-text"
                    : "border-transparent text-text-secondary hover:bg-surface-100 hover:text-text"
                )}
              >
                <div className="flex items-center gap-3">
                  <UserIcon className="w-4 h-4" />
                  Details
                </div>
              </button>

              <button
                onClick={() => setActiveTab("orders")}
                className={cn(
                  "w-full flex items-center justify-between px-6 py-4 font-sans text-sm transition-all border-l-2",
                  activeTab === "orders"
                    ? "border-accent bg-surface-100 text-text"
                    : "border-transparent text-text-secondary hover:bg-surface-100 hover:text-text"
                )}
              >
                <div className="flex items-center gap-3">
                  <Package className="w-4 h-4" />
                  Order History
                </div>
                {orders.length > 0 && (
                  <span className="text-[10px] bg-surface-200 px-2 py-1">{orders.length}</span>
                )}
              </button>

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-6 py-4 font-sans text-sm text-red-400 hover:bg-red-400/5 transition-all border-l-2 border-transparent mt-8"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Main Content Pane */}
          <div className="lg:col-span-3">
            {activeTab === "profile" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-surface-50 border border-line p-8 md:p-10"
              >
                <h2 className="font-serif text-2xl text-text mb-8 border-b border-line pb-4">Personal Information</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Full Name</label>
                    <div className="w-full bg-surface border border-line px-4 py-4 text-text font-sans text-sm">
                      {profile?.full_name || "—"}
                    </div>
                  </div>
                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Email Address</label>
                    <div className="w-full bg-surface border border-line px-4 py-4 text-text font-sans text-sm">
                      {user.email}
                    </div>
                  </div>
                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Phone Number</label>
                    <div className="w-full bg-surface border border-line px-4 py-4 text-text font-sans text-sm">
                      {profile?.phone || "—"}
                    </div>
                  </div>
                  <div>
                    <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Member Since</label>
                    <div className="w-full bg-surface border border-line px-4 py-4 text-text-secondary font-sans text-sm">
                      {new Date(user.created_at).toLocaleDateString("en-US", {
                        year: "numeric", month: "long", day: "numeric"
                      })}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "orders" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {orders.length === 0 ? (
                  <div className="bg-surface-50 border border-line p-16 text-center">
                    <Package className="w-12 h-12 text-text-muted mx-auto mb-6" />
                    <h3 className="font-serif text-2xl text-text mb-3">No Order History</h3>
                    <p className="font-sans text-text-secondary text-sm mb-8">You haven&apos;t placed any orders yet.</p>
                    <button onClick={() => router.push('/shop')} className="font-sans text-sm tracking-widest uppercase text-accent border-b border-accent pb-1">
                      Browse Collection
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {orders.map((order) => (
                      <div key={order.id} className="bg-surface-50 border border-line p-6 md:p-8 flex flex-col md:flex-row gap-6 md:items-center justify-between">

                        <div>
                          <p className="font-sans text-xs tracking-widest uppercase text-text-muted mb-2">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </p>
                          <p className="font-serif text-xl text-text">
                            {new Date(order.created_at).toLocaleDateString("en-US", {
                              year: "numeric", month: "short", day: "numeric"
                            })}
                          </p>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="flex flex-col md:items-end gap-2">
                            <span className={cn(
                              "px-3 py-1 font-sans text-[10px] tracking-widest uppercase border",
                              statusColor[order.status] || "text-text-secondary border-line"
                            )}>
                              {order.status}
                            </span>
                            <div className="flex items-center gap-2 font-sans text-sm">
                              <span className="text-text-secondary">{order.items.length} items</span>
                              <span className="text-text-muted">•</span>
                              <span className="text-text">{formatPrice(order.total_amount)}</span>
                            </div>
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
