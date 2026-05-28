# Grablt — Curated E-Commerce Storefront

A luxury e-commerce web app built with **Next.js 14**, **Supabase**, **Tailwind CSS**, and **Razorpay**. Features product catalog, shopping cart, checkout, order management, and an admin panel for product CRUD.

---

## Tech Stack

- **Framework:** Next.js 14 (App Router, Server Components)
- **Language:** TypeScript
- **Styling:** Tailwind CSS 3.4 + CSS Variables (light/dark themes)
- **Database:** Supabase (PostgreSQL)
- **Auth:** Supabase Auth (email/password + Google OAuth)
- **Payments:** Razorpay
- **State:** Zustand (cart), React Hook Form (forms)
- **Animation:** Framer Motion
- **Icons:** Lucide React

---

## Prerequisites

1. **Node.js 18+** installed
2. **npm** or **yarn**
3. A **Supabase** project ([create one](https://supabase.com))
4. A **Razorpay** account ([sign up](https://razorpay.com))

---

## Step-by-Step Setup

### 1. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd storecode
npm install
```

### 2. Configure Environment Variables

Copy the example file and fill in your keys:

```bash
cp .env.local.example .env.local
```

Open `.env.local` and update the following values:

| Variable | Where to get it | Required |
|----------|----------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard > Settings > API > Project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Dashboard > Settings > API > `anon` public key | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard > Settings > API > `service_role` secret key | Yes |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay Dashboard > Settings > API Keys | Yes |
| `RAZORPAY_KEY_SECRET` | Razorpay Dashboard > Settings > API Keys | Yes |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` for local dev | Yes |
| `SEED_SECRET` | Run: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | Yes |

**Security warning:** Never commit `.env.local` to Git. It is already in `.gitignore`.

### 3. Set Up the Database Schema

In your Supabase project, open the **SQL Editor** and run the contents of `seed.sql` (or create the `products` table manually with columns matching `lib/types.ts`).

Required table: `public.products`

Key columns:
- `id` (uuid, primary key)
- `name`, `slug`, `description`
- `price` (integer, paise)
- `compare_at_price` (integer, nullable)
- `category`, `tags` (text[]), `images` (text[])
- `variants` (jsonb)
- `stock_quantity` (integer)
- `is_active` (boolean)
- `metadata` (jsonb)
- `created_at`, `updated_at`

### 4. Seed Sample Products (Optional)

```bash
# Generate the seed secret first if you haven't
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Then run the seed API
curl -H "Authorization: Bearer YOUR_SEED_SECRET" \
     http://localhost:3000/api/seed
```

This populates the database with 12 luxury sample products.

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Features

### Storefront
- **Homepage** with featured products, deals, categories, and newsletter signup
- **Shop page** with category filter, search, and sort (price/newest)
- **Product detail** pages with variant selection, related products
- **Cart** with add/remove/update quantity, fly-to-cart animation
- **Checkout** with Razorpay integration (server-side price verification)
- **Order history** on the account page

### Authentication
- Email/password login & registration
- Google OAuth (one-click sign in)
- Protected routes via middleware session refresh

### Admin Panel
Navigate to `/admin/products` to manage your catalog:

- **View all products** in a searchable table
- **Add products** via an interactive modal
- **Edit products** inline
- **Delete products** with confirmation
- Fields supported: name, slug, description, price, compare-at price, stock, category, tags, image URLs, variants (size/color/stock), metadata JSON, active/inactive toggle

### Security
- CSRF token validation
- Rate limiting on API routes (auth, orders, seed, admin)
- Open-redirect protection on OAuth callbacks
- Server-side price verification at checkout (never trust client prices)
- Audit logging for security events

---

## Selling Meesho Products (Dropshipping)

Since Meesho does not offer a public API, the workflow is **manual**:

1. Find a product on the Meesho app
2. Copy the product details (name, description, images, variants)
3. Go to `/admin/products` and click **Add Product**
4. Fill in the form:
   - **Price:** Your selling price (in paise). Example: `89900` = ₹899
   - **Compare at price:** The "MRP" to show a discount
   - **Images:** Upload images to your own storage (Supabase Storage, Cloudinary, or `public/images/`) and paste the URLs
   - **Metadata:** Use the JSON field to track source info:
     ```json
     {"source": "meesho", "meesho_id": "12345", "cost_price": 45000}
     ```
5. When a customer places an order on your site, manually place the same order on the Meesho app using the customer's shipping address
6. Meesho suppliers ship directly to your customer

**Tip:** The `metadata` field is invisible to shoppers but helps you track margins and suppliers.

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server (localhost:3000) |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

---

## Project Structure

```
app/
  page.tsx              # Homepage
  shop/                 # Product listing with filters
  product/[slug]/       # Product detail page
  auth/                 # Login, register, OAuth callback
  account/              # User profile & orders
  admin/products/       # Admin product management
  api/
    orders/             # Create & list orders
    verify-payment/     # Razorpay payment verification
    seed/               # Seed sample products
    admin/products/     # Admin CRUD API
components/
  product/ProductCard.tsx
  layout/               # Header, Footer, CartDrawer
  ui/                   # Reusable UI components
lib/
  supabase/             # Client, server, admin, middleware clients
  store/cart.ts         # Zustand cart store
  types.ts              # TypeScript interfaces
  rate-limit.ts         # In-memory rate limiter
  validate-redirect.ts  # Open-redirect protection
public/
  images/products/      # Product images
```

---

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import the repo on [Vercel](https://vercel.com)
3. Add all environment variables from `.env.local` in the Vercel Dashboard
4. Deploy

### Self-Hosted / Other Platforms

```bash
npm run build
npm run start
```

Make sure all environment variables are set in your hosting environment.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `SEED_SECRET is not configured` error | Set `SEED_SECRET` in `.env.local` |
| `Too many requests` on seed API | Wait 1 minute — seed endpoint is rate-limited to 3/min |
| Products not showing | Check that `is_active = true` and the `products` table exists |
| Images not loading | Ensure image URLs are absolute (`https://...`) or exist in `public/` |
| Cart not persisting | Cart is in-memory (Zustand). To persist, enable Zustand persist middleware |

---

## License

This project is private and for educational/commercial use by the owner.
