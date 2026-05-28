/**
 * Shared client-IP extraction for rate limiting and audit logging.
 *
 * Trust model: this function assumes the app is deployed behind a trusted
 * reverse proxy (Vercel, Cloudflare, Nginx) that sets a platform-specific
 * header the client cannot spoof.
 *
 * Priority: Vercel → Cloudflare → generic X-Forwarded-For → X-Real-IP →
 *           socket.remoteAddress (Node.js fallback).
 * If deployed without a trusted proxy, all IPs will be "unknown" and rate
 * limiting collapses to a single bucket — document your deployment setup.
 */
export function getClientIp(request: Request): string {
  // Vercel: x-vercel-forwarded-for is set by Vercel's edge, not spoofable
  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0].trim();

  // Cloudflare: cf-connecting-ip is set by Cloudflare's edge
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim();

  // Generic reverse proxy — only trust if you control the proxy config
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  // Node.js fallback — works on bare-metal / Docker deploys without a proxy.
  // `Request` may carry a `socket` in Node runtimes (not available in Edge).
  try {
    const sock = (request as Request & { socket?: { remoteAddress?: string } }).socket;
    if (sock?.remoteAddress) return sock.remoteAddress;
  } catch {
    // Not a Node runtime — no socket available.
  }

  return "unknown";
}
