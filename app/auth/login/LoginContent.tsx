"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { validateRedirect } from "@/lib/validate-redirect";
import { getAppOrigin } from "@/lib/auth/get-app-origin";
import { checkAuthThrottle } from "@/lib/auth/check-throttle";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email").max(254),
  password: z.string().min(1, "Password is required").max(128),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginContent() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = validateRedirect(searchParams.get("redirect"), "/");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setError(null);

    // Pre-flight throttle check. Fails OPEN if the throttle endpoint is
    // unreachable so a server outage doesn't lock everyone out — Supabase
    // Auth still applies its own limit as the authoritative defense.
    const t = await checkAuthThrottle("login");
    if (!t.allowed) {
      setError(t.message ?? "Too many attempts. Please try again later.");
      setIsLoading(false);
      return;
    }

    const supabase = createClient();

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (authError) {
      setError(authError.message);
      setIsLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  };

  const handleGoogleLogin = async () => {
    const supabase = createClient();
    // Prefer the configured app URL so the OAuth redirect is anchored to a
    // known origin rather than whatever the browser claims `window.location` is.
    const origin = getAppOrigin();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback?redirect=${encodeURIComponent(redirect)}`,
      },
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center py-20 px-6 relative overflow-hidden">
      {/* Background elements */}
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-surface-100 blur-[100px] rounded-full pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[440px]"
      >
        <div className="text-center mb-12">
          <Link href="/" className="font-serif text-3xl text-text mb-6 inline-block hover:text-text/80 transition-colors">
            Grablt.
          </Link>
          <h1 className="font-serif text-4xl text-text mb-3">Sign In</h1>
          <p className="font-sans text-sm text-text-secondary">Access your exclusive profile.</p>
        </div>

        <div className="bg-surface-50/80 backdrop-blur-xl border border-line p-8 md:p-10">
          {error && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 text-red-400 font-sans text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label htmlFor="login-email" className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("email")}
                  type="email"
                  placeholder="your@email.com"
                  className="w-full bg-surface border border-line rounded-none px-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                  id="login-email"
                />
              </div>
              {errors.email && (
                <p className="text-red-400 text-xs mt-2">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="login-password" className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full bg-surface border border-line rounded-none pl-12 pr-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                  id="login-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted hover:text-text transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-400 text-xs mt-2">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors flex items-center justify-center mt-8"
            >
              {isLoading ? "Authenticating..." : "Sign In"}
              {!isLoading && <ArrowRight className="w-4 h-4 ml-3" />}
            </button>
          </form>

          <div className="flex items-center gap-4 my-8">
            <div className="flex-1 h-[1px] bg-surface-200" />
            <span className="font-sans text-[10px] tracking-[0.2em] text-text-muted uppercase">Or</span>
            <div className="flex-1 h-[1px] bg-surface-200" />
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full py-4 bg-surface border border-line text-text font-sans text-sm hover:border-line transition-colors flex items-center justify-center gap-3"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          <p className="text-center font-sans text-sm text-text-muted mt-8">
            Don&apos;t have an account?{" "}
            <Link href="/auth/register" className="text-text hover:text-accent transition-colors border-b border-transparent hover:border-accent">
              Create Profile
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
