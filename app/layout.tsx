import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/layout/CartDrawer";
import ScrollProgress from "@/components/ui/ScrollProgress";
import BackToTop from "@/components/ui/BackToTop";
import { Toaster } from "sonner";
import { ThemeProvider, themeInitScript } from "@/components/ui/ThemeProvider";

// Font loading
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Grablt | Curated Online Store",
  description:
    "Shop curated essentials, watches, leather goods, accessories, fragrances and more at Grablt. Free shipping over ₹5000.",
  keywords: ["online store", "shop", "watches", "leather", "accessories", "fragrances", "ecommerce"],
  openGraph: {
    title: "Grablt | Curated Online Store",
    description:
      "Shop curated essentials at Grablt. Free shipping over ₹5000.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`} suppressHydrationWarning>
      <head>
        {/* Inline script: applies the persisted theme class before paint to avoid FOUC */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans antialiased bg-surface text-text min-h-screen relative overflow-x-hidden">
        <ThemeProvider>
          <ScrollProgress />
          <BackToTop />

          {/* Toast Notifications */}
          <Toaster
            position="bottom-right"
            toastOptions={{
              className: "font-sans text-sm tracking-wide",
            }}
            theme="system"
          />

          <Header />
          <CartDrawer />

          <main className="min-h-screen pt-[96px] lg:pt-[140px]">{children}</main>

          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
