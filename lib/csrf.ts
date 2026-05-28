/**
 * CSRF protection via Origin / Referer header validation.
 *
 * For same-origin POST requests the browser always sends an `Origin` or
 * `Referer` header. If neither is present or the origin doesn't match our
 * app, the request is rejected.
 *
 * This is a lightweight alternative to token-based CSRF protection and works
 * well for API routes that are called via fetch() from the same origin.
 */

/**
 * Validate that the request originates from the same application.
 *
 * @param request  The incoming Request object
 * @returns        `true` if the origin is valid, `false` otherwise
 */
export function validateOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");

    // Determine the expected origin from environment
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    const expectedOrigins = getExpectedOrigins(appUrl);

    // Check Origin header first (most reliable for fetch requests)
    if (origin) {
        return expectedOrigins.some((expected) => origin === expected);
    }

    // Fall back to Referer header
    if (referer) {
        try {
            const refererUrl = new URL(referer);
            const refererOrigin = refererUrl.origin;
            return expectedOrigins.some((expected) => refererOrigin === expected);
        } catch {
            return false;
        }
    }

    // If neither Origin nor Referer is present, reject in production
    // but allow in development (some tools don't send these headers)
    if (process.env.NODE_ENV === "production") {
        return false;
    }

    // In development, allow requests without Origin/Referer
    return true;
}

/**
 * Get the list of valid origins for the application.
 */
function getExpectedOrigins(appUrl: string | undefined): string[] {
    const origins: string[] = [];

    if (appUrl) {
        try {
            const url = new URL(appUrl);
            origins.push(url.origin);
        } catch {
            // Invalid URL, skip
        }
    }

    // Always allow localhost in development
    if (process.env.NODE_ENV !== "production") {
        origins.push("http://localhost:3000");
        origins.push("http://127.0.0.1:3000");
    }

    // Vercel preview deployments
    if (process.env.VERCEL_URL) {
        origins.push(`https://${process.env.VERCEL_URL}`);
    }

    return origins;
}
