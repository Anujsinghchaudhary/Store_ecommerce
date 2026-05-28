import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit, getClientIp, rateLimitHeaders, SEED_RATE_LIMIT } from "@/lib/rate-limit";

const products = [
  {
    name: "Chronograph Noir",
    slug: "chronograph-noir",
    description: "A masterpiece of precision engineering. The Chronograph Noir combines Swiss movement with Italian design — featuring a black ceramic case, sapphire crystal, and hand-stitched alligator strap. Water resistant to 100m.",
    price: 45999,
    compare_at_price: 54999,
    category: "watches",
    tags: ["bestseller", "new-arrival", "luxury"],
    images: ["/images/products/watch-1.jpg"],
    variants: [
      { size: "42mm", color: "Black", stock: 12 },
      { size: "38mm", color: "Black", stock: 8 },
      { size: "42mm", color: "Rose Gold", stock: 5 },
    ],
    stock_quantity: 25,
    is_active: true,
  },
  {
    name: "Heritage Leather Briefcase",
    slug: "heritage-leather-briefcase",
    description: "Crafted from full-grain Tuscan leather, this briefcase ages beautifully with each passing year. Features hand-burnished edges, solid brass hardware, and a suede-lined interior with padded laptop compartment.",
    price: 32999,
    compare_at_price: null,
    category: "leather",
    tags: ["handcrafted", "italian-leather"],
    images: ["/images/products/briefcase-1.jpg"],
    variants: [
      { color: "Cognac", stock: 15 },
      { color: "Dark Brown", stock: 10 },
      { color: "Black", stock: 8 },
    ],
    stock_quantity: 33,
    is_active: true,
  },
  {
    name: "Aviator Titanium Sunglasses",
    slug: "aviator-titanium-sunglasses",
    description: "Ultra-lightweight titanium frames paired with polarized Zeiss lenses. These aviators offer unparalleled clarity and UV400 protection while weighing just 18 grams. Includes a hand-sewn leather case.",
    price: 18999,
    compare_at_price: 22999,
    category: "eyewear",
    tags: ["titanium", "polarized", "lightweight"],
    images: ["/images/products/sunglasses-1.jpg"],
    variants: [
      { color: "Gunmetal", stock: 20 },
      { color: "Gold", stock: 15 },
      { color: "Silver", stock: 12 },
    ],
    stock_quantity: 47,
    is_active: true,
  },
  {
    name: "Oud Noir Eau de Parfum",
    slug: "oud-noir-eau-de-parfum",
    description: "A hauntingly beautiful fragrance that opens with bergamot and black pepper, transitions through a heart of oud and rose absolute, and settles into a base of amber, musk, and vetiver. 100ml bottle.",
    price: 12999,
    compare_at_price: null,
    category: "fragrances",
    tags: ["oud", "unisex", "luxury-fragrance"],
    images: ["/images/products/fragrance-1.jpg"],
    variants: [
      { size: "50ml", stock: 30 },
      { size: "100ml", stock: 20 },
    ],
    stock_quantity: 50,
    is_active: true,
  },
  {
    name: "Minimalist Card Holder",
    slug: "minimalist-card-holder",
    description: "Slim, refined, and built to last. This card holder is carved from a single piece of Horween shell cordovan leather. Holds up to 8 cards with an easy-access center pocket.",
    price: 5999,
    compare_at_price: 7999,
    category: "leather",
    tags: ["everyday-carry", "minimalist"],
    images: ["/images/products/cardholder-1.jpg"],
    variants: [
      { color: "Burgundy", stock: 25 },
      { color: "Black", stock: 30 },
      { color: "Navy", stock: 18 },
    ],
    stock_quantity: 73,
    is_active: true,
  },
  {
    name: "Skeleton Automatic Watch",
    slug: "skeleton-automatic-watch",
    description: "Peer into the soul of timekeeping. This skeleton automatic reveals its intricate mechanical movement through a transparent sapphire dial. 316L stainless steel case with exhibition caseback.",
    price: 68999,
    compare_at_price: 79999,
    category: "watches",
    tags: ["automatic", "skeleton", "premium"],
    images: ["/images/products/watch-2.jpg"],
    variants: [
      { size: "44mm", color: "Silver", stock: 6 },
      { size: "44mm", color: "Black PVD", stock: 4 },
    ],
    stock_quantity: 10,
    is_active: true,
  },
  {
    name: "Venetian Leather Belt",
    slug: "venetian-leather-belt",
    description: "Hand-dyed vegetable-tanned leather from the Veneto region. Features a custom-cast solid brass buckle and unique patina that develops with wear. Width: 35mm.",
    price: 8999,
    compare_at_price: null,
    category: "accessories",
    tags: ["handcrafted", "italian"],
    images: ["/images/products/belt-1.jpg"],
    variants: [
      { size: "32", color: "Tan", stock: 12 },
      { size: "34", color: "Tan", stock: 15 },
      { size: "36", color: "Tan", stock: 10 },
      { size: "32", color: "Black", stock: 14 },
      { size: "34", color: "Black", stock: 18 },
      { size: "36", color: "Black", stock: 11 },
    ],
    stock_quantity: 80,
    is_active: true,
  },
  {
    name: "Cashmere Travel Scarf",
    slug: "cashmere-travel-scarf",
    description: "Woven from Grade-A Mongolian cashmere, this oversized scarf doubles as a wrap for long flights. Incredibly soft, lightweight, and warm. Finished with hand-rolled edges.",
    price: 14999,
    compare_at_price: 17999,
    category: "accessories",
    tags: ["cashmere", "travel", "unisex"],
    images: ["/images/products/scarf-1.jpg"],
    variants: [
      { color: "Charcoal", stock: 20 },
      { color: "Camel", stock: 15 },
      { color: "Ivory", stock: 12 },
    ],
    stock_quantity: 47,
    is_active: true,
  },
  {
    name: "Architect Pen",
    slug: "architect-pen",
    description: "Machined from a single billet of Grade 5 titanium, this pen is engineered for a lifetime of use. Features a Schmidt P900 refill, magnetic cap closure, and a perfectly balanced 38-gram body.",
    price: 6499,
    compare_at_price: null,
    category: "accessories",
    tags: ["titanium", "edc", "writing"],
    images: ["/images/products/pen-1.jpg"],
    variants: [
      { color: "Raw Titanium", stock: 35 },
      { color: "Black DLC", stock: 20 },
    ],
    stock_quantity: 55,
    is_active: true,
  },
  {
    name: "Weekend Duffle Bag",
    slug: "weekend-duffle-bag",
    description: "The perfect companion for weekend getaways. Full-grain leather body with waxed canvas panels, solid brass zippers, and a detachable shoulder strap. Fits airline carry-on requirements.",
    price: 27999,
    compare_at_price: 32999,
    category: "leather",
    tags: ["travel", "duffle", "carry-on"],
    images: ["/images/products/duffle-1.jpg"],
    variants: [
      { color: "Olive/Tan", stock: 10 },
      { color: "Black/Black", stock: 8 },
    ],
    stock_quantity: 18,
    is_active: true,
  },
  {
    name: "Rose Absolute Candle",
    slug: "rose-absolute-candle",
    description: "Hand-poured with natural soy wax and infused with Bulgarian rose absolute, sandalwood, and a whisper of vanilla. Burns for 60 hours in a mouth-blown glass vessel. 300g.",
    price: 4999,
    compare_at_price: null,
    category: "fragrances",
    tags: ["home", "candle", "soy-wax"],
    images: ["/images/products/candle-1.jpg"],
    variants: [{ size: "300g", stock: 40 }],
    stock_quantity: 40,
    is_active: true,
  },
  {
    name: "Opera Cufflinks",
    slug: "opera-cufflinks",
    description: "Sterling silver cufflinks with hand-set onyx cabochons. A study in understated elegance — catch the light at formal occasions without demanding attention. Presented in a walnut gift box.",
    price: 9999,
    compare_at_price: 12999,
    category: "accessories",
    tags: ["formal", "sterling-silver", "gift"],
    images: ["/images/products/cufflinks-1.jpg"],
    variants: [
      { color: "Silver/Onyx", stock: 22 },
      { color: "Gold/Onyx", stock: 15 },
    ],
    stock_quantity: 37,
    is_active: true,
  },
];

export async function GET(request: Request) {
  // ── Block seed endpoint entirely in production ────────────────────
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // ── Rate limiting (M1) ────────────────────────────────────────────
  const ip = getClientIp(request);
  const rlResult = rateLimit(`seed:${ip}`, SEED_RATE_LIMIT);
  const rlHeaders = rateLimitHeaders(rlResult);

  if (!rlResult.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: rlHeaders }
    );
  }

  // ── Require SEED_SECRET (M1) ──────────────────────────────────────
  // SEED_SECRET is now mandatory even in dev to prevent accidental seeding
  const seedSecret = process.env.SEED_SECRET;
  if (!seedSecret) {
    return NextResponse.json(
      { error: "SEED_SECRET environment variable is not configured. Set it to enable seeding." },
      { status: 403, headers: rlHeaders }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${seedSecret}`) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: rlHeaders });
  }

  try {
    const adminClient = createAdminClient();

    // Check if products already exist
    const { count } = await adminClient
      .from("products")
      .select("*", { count: "exact", head: true });

    if (count && count > 0) {
      return NextResponse.json({
        message: `Database already has ${count} products. Skipping seed.`,
      });
    }

    const { data, error } = await adminClient
      .from("products")
      .insert(products)
      .select();

    if (error) {
      // Sanitize error details — only show in non-production
      const isProd = (process.env.NODE_ENV as string) === "production";
      return NextResponse.json(
        { error: "Failed to seed", ...(isProd ? {} : { details: error.message }) },
        { status: 500, headers: rlHeaders }
      );
    }

    return NextResponse.json({
      message: `Successfully seeded ${data.length} products`,
      products: data.map((p) => ({ id: p.id, name: p.name, slug: p.slug })),
    });
  } catch (error) {
    // Sanitize error details — never leak String(error) to client
    const isProd = (process.env.NODE_ENV as string) === "production";
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: "Internal error", ...(isProd ? {} : { details: message }) },
      { status: 500, headers: rlHeaders }
    );
  }
}
