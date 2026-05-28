# UI Interactivity Enhancement Plan

## Current State Analysis

The **Grablt** store already has a solid foundation of interactive elements:

| Existing Feature | Location |
|---|---|
| Custom cursor with hover state | `components/ui/CustomCursor.tsx` |
| Magnetic button effect | `components/ui/MagneticButton.tsx` |
| Particle background | `components/ui/LiveBackground.tsx` |
| Page transitions with blur | `components/layout/PageTransition.tsx` |
| Scroll-triggered animations | `lib/hooks/useInView.ts` |
| Framer Motion fadeUp/stagger | `app/page.tsx` |
| Cart drawer slide animation | `components/layout/CartDrawer.tsx` |
| Product card hover image swap | `components/product/ProductCard.tsx` |
| Quick Add overlay on hover | `components/product/ProductCard.tsx` |
| Marquee ticker | `app/page.tsx` |

---

## Proposed Enhancements

### 1. 3D Tilt Card Effect on ProductCard
**File:** `components/product/ProductCard.tsx`

Add a perspective-based 3D tilt that follows the mouse position on the card. The card subtly rotates on X/Y axes based on cursor position, with a glossy highlight overlay that moves with the cursor.

```
- Track mouse position relative to card center
- Apply rotateX/rotateY transforms with perspective
- Add a radial gradient highlight overlay that follows cursor
- Reset on mouse leave with spring animation
```

### 2. Animated Text Reveal on Hero
**File:** `app/page.tsx`

Split the hero heading into individual characters/words and stagger their reveal animation. Each character slides up from below with opacity transition, creating a dramatic editorial entrance.

```
- Split "Redefining Dark Editorial Luxury" into words
- Each word animates with clip-path reveal from bottom
- Stagger delay of 0.08s per word
- Subtitle fades in after heading completes
```

### 3. Mouse-Following Gradient Glow on Hero
**File:** `app/page.tsx`

Add a large, soft radial gradient that follows the mouse cursor within the hero section. Creates a spotlight/ambient light effect.

```
- Track mouse position within hero section
- Render a large radial gradient div positioned at cursor
- Use accent color at very low opacity
- Smooth spring-based following with slight lag
```

### 4. Scroll Progress Indicator
**File:** New component `components/ui/ScrollProgress.tsx` + `app/layout.tsx`

A thin accent-colored bar at the very top of the viewport that fills based on scroll progress. Provides visual feedback of page position.

```
- Fixed position at top of viewport, z-50
- Width based on scrollY / scrollHeight
- Accent color with subtle glow
- Smooth animation via framer-motion useScroll
```

### 5. Animated Counter for Stats
**File:** New component `components/ui/AnimatedCounter.tsx` + `app/page.tsx`

When the stats section scrolls into view, the numbers animate from 0 to their final value. "5K+" counts up, "4.9" counts up with decimal precision.

```
- Use useInView hook to trigger
- Animate number from 0 to target using requestAnimationFrame
- Easing function for natural count-up feel
- Format with appropriate suffix like K+ or /5
```

### 6. Image Zoom on Hover for Product Detail
**File:** `app/product/[slug]/ProductDetailClient.tsx`

The main product image zooms into the area where the cursor is hovering, similar to luxury e-commerce sites like Mr Porter.

```
- On mouse enter, show zoomed view overlay
- Track mouse position relative to image bounds
- Use transform: scale with transform-origin at cursor position
- Smooth transition on enter/exit
- Works on desktop only
```

### 7. Full-Screen Search Modal
**File:** New component `components/ui/SearchModal.tsx` + `components/layout/Header.tsx`

Clicking the search icon opens a full-screen overlay with a large search input, animated entrance, and search results preview.

```
- AnimatePresence overlay with backdrop blur
- Large centered search input with auto-focus
- Staggered entrance animation for modal elements
- Close on Escape key or backdrop click
- Optional: show recent/popular searches as tags
```

### 8. Back-to-Top Floating Button
**File:** New component `components/ui/BackToTop.tsx` + `app/layout.tsx`

A floating button that appears after scrolling down 400px. Clicking it smoothly scrolls to top.

```
- Fixed position bottom-right
- Appears with scale animation after scroll threshold
- MagneticButton wrapper for magnetic effect
- Arrow up icon with rotation animation on hover
- Smooth scroll to top on click
```

### 9. Layout Animation for Shop Filtering
**File:** `app/shop/ShopPageClient.tsx`

When category filters change, products animate to their new positions using Framer Motion layout animations instead of abruptly re-rendering.

```
- Wrap each ProductCard with motion.div and layout prop
- Add layoutId based on product.id
- AnimatePresence for enter/exit of filtered products
- Stagger children for entrance
- Smooth position transition when items rearrange
```

### 10. Image Reveal Animation with Clip-Path
**File:** `app/about/page.tsx` + `app/collections/page.tsx`

Images reveal with a dramatic clip-path animation when they scroll into view. Starts as a thin vertical slit and expands outward.

```
- Use useInView to trigger
- Animate clip-path from inset(0 50% 0 50%) to inset(0)
- Duration 1.2s with premium easing
- Slight scale animation simultaneously
- Apply to About page images and Collections page cards
```

### 11. Fly-to-Cart Animation
**File:** `components/product/ProductCard.tsx` + `components/layout/Header.tsx`

When clicking Quick Add, a small thumbnail of the product flies from the card to the cart icon in the header.

```
- On Quick Add click, get bounding rect of product image and cart icon
- Create a fixed-position clone that animates between the two points
- Scale down and add opacity as it travels
- Cart icon bounces/pulses when item arrives
- Use framer-motion animate with keyframes
```

### 12. Ripple Effect on Primary Buttons
**File:** New component `components/ui/RippleButton.tsx`

A Material Design-inspired ripple effect that emanates from the click point on all primary CTA buttons.

```
- Track click position relative to button
- Create a span element at click point with expanding circle animation
- Use accent color at low opacity
- Auto-remove after animation completes
- Wrap existing button styles
```

### 13. Newsletter Success Animation in Footer
**File:** `components/layout/Footer.tsx`

When the newsletter form is submitted, show a success animation instead of just preventing default.

```
- Track submission state
- On submit, animate checkmark icon drawing in
- Text changes to confirmation message with fade
- Subtle confetti or particle burst
- Reset after 3 seconds
```

---

## Implementation Priority

```mermaid
graph TD
    A[High Impact + Low Effort] --> B[3D Tilt Card]
    A --> C[Scroll Progress Bar]
    A --> D[Animated Counter]
    A --> E[Back-to-Top Button]
    
    F[High Impact + Medium Effort] --> G[Text Reveal Hero]
    F --> H[Search Modal]
    F --> I[Layout Animation Shop]
    F --> J[Image Zoom Product Detail]
    
    K[Medium Impact + Higher Effort] --> L[Fly-to-Cart]
    K --> M[Mouse Gradient Glow]
    K --> N[Clip-Path Image Reveal]
    K --> O[Ripple Button]
    K --> P[Newsletter Animation]
    
    style A fill:#6366f1,color:#fff
    style F fill:#6366f1,color:#fff
    style K fill:#6366f1,color:#fff
```

### Phase 1 - Quick Wins
1. 3D Tilt Card Effect
2. Scroll Progress Indicator
3. Animated Counter
4. Back-to-Top Button

### Phase 2 - Core Enhancements
5. Animated Text Reveal on Hero
6. Full-Screen Search Modal
7. Layout Animation for Shop Filtering
8. Image Zoom on Product Detail

### Phase 3 - Polish & Delight
9. Fly-to-Cart Animation
10. Mouse-Following Gradient Glow
11. Clip-Path Image Reveal
12. Ripple Effect on Buttons
13. Newsletter Success Animation

---

## Technical Notes

- All animations use **framer-motion** which is already a dependency
- No new npm packages needed for most features
- All new components follow the existing pattern of `use client` directive
- Animations should respect `prefers-reduced-motion` media query
- Mobile considerations: tilt/zoom effects are desktop-only; touch alternatives provided
- Performance: use `will-change` and `transform` only for GPU-accelerated animations
