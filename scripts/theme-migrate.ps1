# Bulk-replace dark-only Tailwind classes with theme-token equivalents.
# One-off migration script.

$root = Split-Path -Parent $PSScriptRoot

$files = @(
  'app/about/page.tsx',
  'app/account/AccountClient.tsx',
  'app/auth/login/LoginContent.tsx',
  'app/auth/register/page.tsx',
  'app/checkout/page.tsx',
  'app/collections/page.tsx',
  'app/not-found.tsx',
  'app/order-confirmation/OrderConfirmationContent.tsx',
  'app/product/[slug]/ProductDetailClient.tsx',
  'app/shop/ShopPageClient.tsx',
  'app/error.tsx',
  'components/ui/SearchModal.tsx',
  'components/ui/BackToTop.tsx',
  'components/ui/RippleButton.tsx'
)

# Order matters: longer / more specific patterns first.
$pairs = @(
  @('bg-[#080808]/80',  'bg-surface/80'),
  @('bg-[#080808]',     'bg-surface'),
  @('bg-[#0a0a0a]',     'bg-surface'),
  @('bg-[#0A0A0A]',     'bg-surface'),
  @('bg-[#0c0c0c]',     'bg-surface'),
  @('bg-[#111111]/30',  'bg-surface-50/30'),
  @('bg-[#111111]/50',  'bg-surface-50/50'),
  @('bg-[#111111]/80',  'bg-surface-50/80'),
  @('bg-[#111111]',     'bg-surface-50'),
  @('bg-[#161616]',     'bg-surface-100'),
  @('bg-[#1c1c1c]',     'bg-surface-200'),
  @('bg-[#1C1C1C]',     'bg-surface-200'),
  @('bg-[#242424]',     'bg-surface-300'),
  @('border-white/5',   'border-line'),
  @('border-white/10',  'border-line'),
  @('border-white/20',  'border-line'),
  @('border-white/30',  'border-line'),
  @('border-white/40',  'border-line'),
  @('text-white/10',    'text-text-muted'),
  @('text-white/20',    'text-text-muted'),
  @('text-white/30',    'text-text-muted'),
  @('text-white/40',    'text-text-muted'),
  @('text-white/50',    'text-text-muted'),
  @('text-white/60',    'text-text-secondary'),
  @('text-white/70',    'text-text-secondary'),
  @('text-white/80',    'text-text/80'),
  @('text-white/90',    'text-text/90'),
  @('bg-white/5',       'bg-surface-100'),
  @('bg-white/10',      'bg-surface-200'),
  @('bg-white/20',      'bg-surface-300'),
  # Primary CTAs (white-on-black -> theme-neutral)
  @('bg-white text-black', 'bg-text text-surface'),
  @('hover:bg-gray-200',   'hover:bg-text/90'),
  # Bare text-white -> text-text (only in pages already migrated, where this
  # almost always referred to "primary text on a dark page", not colored buttons)
  @('hover:text-white',  'hover:text-text'),
  @('text-white',        'text-text')
)

foreach ($rel in $files) {
  $path = Join-Path $root $rel
  if (-not (Test-Path -LiteralPath $path)) {
    Write-Host "SKIP missing $rel"
    continue
  }
  $content = Get-Content -LiteralPath $path -Raw
  $orig = $content
  foreach ($p in $pairs) {
    $from = $p[0]
    $to   = $p[1]
    $content = $content.Replace($from, $to)
  }
  if ($content -ne $orig) {
    Set-Content -LiteralPath $path -Value $content -NoNewline
    Write-Host "UPDATED $rel"
  } else {
    Write-Host "NO CHANGE $rel"
  }
}
