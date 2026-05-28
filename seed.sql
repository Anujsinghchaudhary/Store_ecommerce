-- Seed marketplace products for Grablt.
-- Image URLs use Unsplash's CDN with width/format hints. Hostnames are
-- whitelisted in next.config.mjs (remotePatterns + img-src CSP).
INSERT INTO public.products (name, slug, description, price, compare_at_price, category, tags, images, variants, stock_quantity, is_active, metadata) VALUES
(
  'Chronograph Noir',
  'chronograph-noir',
  'A masterpiece of precision engineering. The Chronograph Noir combines Swiss movement with Italian design — featuring a black ceramic case, sapphire crystal, and hand-stitched alligator strap. Water resistant to 100m.',
  45999,
  54999,
  'watches',
  ARRAY['bestseller', 'new-arrival', 'luxury'],
  ARRAY[
    'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1547996160-81dfa63595aa?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"size": "42mm", "color": "Black", "stock": 12}, {"size": "38mm", "color": "Black", "stock": 8}, {"size": "42mm", "color": "Rose Gold", "stock": 5}]'::jsonb,
  25,
  true,
  '{}'::jsonb
),
(
  'Heritage Leather Briefcase',
  'heritage-leather-briefcase',
  'Crafted from full-grain Tuscan leather, this briefcase ages beautifully with each passing year. Features hand-burnished edges, solid brass hardware, and a suede-lined interior with padded laptop compartment.',
  32999,
  NULL,
  'leather',
  ARRAY['handcrafted', 'italian-leather'],
  ARRAY[
    'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1547949003-9792a18a2601?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Cognac", "stock": 15}, {"color": "Dark Brown", "stock": 10}, {"color": "Black", "stock": 8}]'::jsonb,
  33,
  true,
  '{}'::jsonb
),
(
  'Aviator Titanium Sunglasses',
  'aviator-titanium-sunglasses',
  'Ultra-lightweight titanium frames paired with polarized Zeiss lenses. These aviators offer unparalleled clarity and UV400 protection while weighing just 18 grams. Includes a hand-sewn leather case.',
  18999,
  22999,
  'eyewear',
  ARRAY['titanium', 'polarized', 'lightweight'],
  ARRAY[
    'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1577803645773-f96470509666?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Gunmetal", "stock": 20}, {"color": "Gold", "stock": 15}, {"color": "Silver", "stock": 12}]'::jsonb,
  47,
  true,
  '{}'::jsonb
),
(
  'Oud Noir Eau de Parfum',
  'oud-noir-eau-de-parfum',
  'A hauntingly beautiful fragrance that opens with bergamot and black pepper, transitions through a heart of oud and rose absolute, and settles into a base of amber, musk, and vetiver. 100ml bottle.',
  12999,
  NULL,
  'fragrances',
  ARRAY['oud', 'unisex', 'luxury-fragrance'],
  ARRAY[
    'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1541643600914-78b084683601?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"size": "50ml", "stock": 30}, {"size": "100ml", "stock": 20}]'::jsonb,
  50,
  true,
  '{}'::jsonb
),
(
  'Minimalist Card Holder',
  'minimalist-card-holder',
  'Slim, refined, and built to last. This card holder is carved from a single piece of Horween shell cordovan leather — the same material used in luxury shoes. Holds up to 8 cards with an easy-access center pocket.',
  5999,
  7999,
  'leather',
  ARRAY['everyday-carry', 'minimalist'],
  ARRAY[
    'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1591561954557-26941169b49e?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Burgundy", "stock": 25}, {"color": "Black", "stock": 30}, {"color": "Navy", "stock": 18}]'::jsonb,
  73,
  true,
  '{}'::jsonb
),
(
  'Skeleton Automatic Watch',
  'skeleton-automatic-watch',
  'Peer into the soul of timekeeping. This skeleton automatic reveals its intricate mechanical movement through a transparent sapphire dial. 316L stainless steel case with exhibition caseback.',
  68999,
  79999,
  'watches',
  ARRAY['automatic', 'skeleton', 'premium'],
  ARRAY[
    'https://images.unsplash.com/photo-1622434641406-a158123450f9?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1539874754764-5a96559165b0?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"size": "44mm", "color": "Silver", "stock": 6}, {"size": "44mm", "color": "Black PVD", "stock": 4}]'::jsonb,
  10,
  true,
  '{}'::jsonb
),
(
  'Venetian Leather Belt',
  'venetian-leather-belt',
  'Hand-dyed vegetable-tanned leather from the Veneto region. Each belt features a custom-cast solid brass buckle and unique patina that develops with wear. Width: 35mm.',
  8999,
  NULL,
  'accessories',
  ARRAY['handcrafted', 'italian'],
  ARRAY[
    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1559563458-527698bf5295?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"size": "32", "color": "Tan", "stock": 12}, {"size": "34", "color": "Tan", "stock": 15}, {"size": "36", "color": "Tan", "stock": 10}, {"size": "32", "color": "Black", "stock": 14}, {"size": "34", "color": "Black", "stock": 18}, {"size": "36", "color": "Black", "stock": 11}]'::jsonb,
  80,
  true,
  '{}'::jsonb
),
(
  'Cashmere Travel Scarf',
  'cashmere-travel-scarf',
  'Woven from Grade-A Mongolian cashmere, this oversized scarf doubles as a wrap for long flights. Incredibly soft, lightweight, and warm. Finished with hand-rolled edges.',
  14999,
  17999,
  'accessories',
  ARRAY['cashmere', 'travel', 'unisex'],
  ARRAY[
    'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1611923134239-b9be5816e23d?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Charcoal", "stock": 20}, {"color": "Camel", "stock": 15}, {"color": "Ivory", "stock": 12}]'::jsonb,
  47,
  true,
  '{}'::jsonb
),
(
  'Architect Pen',
  'architect-pen',
  'Machined from a single billet of Grade 5 titanium, this pen is engineered for a lifetime of use. Features a Schmidt P900 refill, magnetic cap closure, and a perfectly balanced 38-gram body.',
  6499,
  NULL,
  'accessories',
  ARRAY['titanium', 'edc', 'writing'],
  ARRAY[
    'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1611923134239-b9be5816e23d?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Raw Titanium", "stock": 35}, {"color": "Black DLC", "stock": 20}]'::jsonb,
  55,
  true,
  '{}'::jsonb
),
(
  'Weekend Duffle Bag',
  'weekend-duffle-bag',
  'The perfect companion for weekend getaways. Full-grain leather body with waxed canvas panels, solid brass zippers, and a detachable shoulder strap. Fits airline carry-on requirements.',
  27999,
  32999,
  'leather',
  ARRAY['travel', 'duffle', 'carry-on'],
  ARRAY[
    'https://images.unsplash.com/photo-1605733513597-a8f8341084e6?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1591561954557-26941169b49e?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Olive/Tan", "stock": 10}, {"color": "Black/Black", "stock": 8}]'::jsonb,
  18,
  true,
  '{}'::jsonb
),
(
  'Rose Absolute Candle',
  'rose-absolute-candle',
  'Hand-poured with natural soy wax and infused with Bulgarian rose absolute, sandalwood, and a whisper of vanilla. Burns for 60 hours in a mouth-blown glass vessel. 300g.',
  4999,
  NULL,
  'fragrances',
  ARRAY['home', 'candle', 'soy-wax'],
  ARRAY[
    'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1588405748880-12d1d2a59d75?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"size": "300g", "stock": 40}]'::jsonb,
  40,
  true,
  '{}'::jsonb
),
(
  'Opera Cufflinks',
  'opera-cufflinks',
  'Sterling silver cufflinks with hand-set onyx cabochons. A study in understated elegance — these pieces catch the light at formal occasions without demanding attention. Presented in a walnut gift box.',
  9999,
  12999,
  'accessories',
  ARRAY['formal', 'sterling-silver', 'gift'],
  ARRAY[
    'https://images.unsplash.com/photo-1559563458-527698bf5295?w=1200&q=80&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1611923134239-b9be5816e23d?w=1200&q=80&auto=format&fit=crop'
  ],
  '[{"color": "Silver/Onyx", "stock": 22}, {"color": "Gold/Onyx", "stock": 15}]'::jsonb,
  37,
  true,
  '{}'::jsonb
);
