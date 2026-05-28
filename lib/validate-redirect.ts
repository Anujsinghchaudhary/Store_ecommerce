/**
 * Safe redirect path validation.
 *
 * Prevents open-redirect attacks by ensuring the redirect target:
 *   1. Starts with a single `/`
 *   2. Does not start with `//` (protocol-relative URL)
 *   3. Does not contain `://` (absolute URL with protocol)
 *   4. Does not contain encoded protocol patterns (`%2f%2f`, `%3a%2f%2f`)
 *   5. Is within a whitelist of allowed path prefixes (optional)
 */

const ALLOWED_PREFIXES = [
    "/",
    "/account",
    "/checkout",
    "/shop",
    "/collections",
    "/product",
    "/order-confirmation",
    "/about",
];

/**
 * Validate a redirect path to prevent open-redirect attacks.
 *
 * @param redirect  The raw redirect value from user input (URL param, query string)
 * @param fallback  Fallback path if validation fails (default: "/")
 * @returns         A safe redirect path
 */
export function validateRedirect(redirect: string | null, fallback = "/"): string {
    if (!redirect) return fallback;

    // Decode any percent-encoded characters to catch obfuscated patterns.
    // Wrapped in try/catch because malformed input like %XY throws URIError.
    let decoded: string;
    try {
        decoded = decodeURIComponent(redirect);
    } catch {
        return fallback;
    }

    // Must start with exactly one "/"
    if (!decoded.startsWith("/")) return fallback;

    // Must not start with "//" (protocol-relative URL like //evil.com)
    if (decoded.startsWith("//")) return fallback;

    // Must not contain "://" (absolute URL like https://evil.com)
    if (/:\/\//i.test(decoded)) return fallback;

    // Must not contain backslash-encoded variants
    if (/\\/.test(decoded)) return fallback;

    // Must match at least one allowed prefix
    const isAllowed = ALLOWED_PREFIXES.some((prefix) =>
        decoded === prefix || decoded.startsWith(prefix + "/")
    );

    if (!isAllowed) return fallback;

    return decoded;
}
