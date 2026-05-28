import { Truck, RotateCcw, ShieldCheck, Wallet, BadgeCheck, HeadphonesIcon } from "lucide-react";

const trust = [
  { icon: Truck, title: "Free Shipping", desc: "Over ₹999" },
  { icon: RotateCcw, title: "Easy Returns", desc: "30 days" },
  { icon: Wallet, title: "Cash on Delivery", desc: "Available" },
  { icon: ShieldCheck, title: "Secure Payments", desc: "UPI · Cards · Wallets" },
  { icon: BadgeCheck, title: "Genuine Products", desc: "100% authentic" },
  { icon: HeadphonesIcon, title: "24/7 Support", desc: "We're here" },
];

/**
 * Indian-marketplace style trust strip. Six tiles, equally weighted, no animation.
 */
export default function TrustBar() {
  return (
    <section className="bg-surface-50 border-y border-line">
      <div className="container mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {trust.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-full bg-cta/10 flex items-center justify-center">
              <Icon className="w-5 h-5 text-cta stroke-[1.75]" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-text text-sm truncate">{title}</p>
              <p className="text-text-muted text-[11px] truncate">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
