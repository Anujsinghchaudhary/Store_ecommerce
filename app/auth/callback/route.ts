import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateRedirect } from "@/lib/validate-redirect";
import { auditLog } from "@/lib/audit-log";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // C4: Use validateRedirect to prevent open-redirect attacks
  const redirect = validateRedirect(searchParams.get("redirect"), "/");

  if (code) {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignore — happens in Server Component context
            }
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${redirect}`);
    }

    // Log failed auth callback
    auditLog({
      type: "auth_failure",
      metadata: {
        reason: "callback_code_exchange_failed",
        error: error.message,
      },
    });
  }

  // Return to login on error
  return NextResponse.redirect(`${origin}/auth/login?error=callback_failed`);
}
