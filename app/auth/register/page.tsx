"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getAppOrigin } from "@/lib/auth/get-app-origin";
import { checkAuthThrottle } from "@/lib/auth/check-throttle";

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().email("Please enter a valid email").max(254),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .regex(/[a-z]/, "Password must contain a lowercase letter")
      .regex(/[A-Z]/, "Password must contain an uppercase letter")
      .regex(/\d/, "Password must contain a number"),
    confirmPassword: z.string().max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setError(null);

    const t = await checkAuthThrottle("register");
    if (!t.allowed) {
      setError(t.message ?? "Too many attempts. Please try again later.");
      setIsLoading(false);
      return;
    }

    const supabase = createClient();

    const { error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          full_name: data.fullName,
        },
        emailRedirectTo: `${getAppOrigin()}/auth/callback`,
      },
    });

    if (authError) {
      setError(authError.message);
      setIsLoading(false);
      return;
    }

    setSuccess(true);
    setIsLoading(false);
  };

  const handleGoogleSignup = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${getAppOrigin()}/auth/callback`,
      },
    });
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center py-20 px-6 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-accent/5 blur-[120px] rounded-full pointer-events-none" />
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 bg-surface-50/80 backdrop-blur-xl border border-line p-12 text-center max-w-[440px] w-full"
        >
          <div className="w-16 h-16 border border-accent/30 rounded-none flex items-center justify-center mx-auto mb-8 bg-accent/5">
            <Mail className="w-6 h-6 text-accent" />
          </div>
          <h2 className="font-serif text-3xl text-text mb-4">Check Your Email</h2>
          <p className="font-sans text-text-secondary text-sm leading-relaxed mb-8">
            We&apos;ve sent an exclusive link to your inbox. Please confirm your email to activate your profile.
          </p>
          <Link href="/" className="font-sans text-xs tracking-widest uppercase text-text-muted hover:text-text transition-colors">
            Return to Home
          </Link>
        </motion.div>
      </div>
    );
  }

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
          <h1 className="font-serif text-4xl text-text mb-3">Create Profile</h1>
          <p className="font-sans text-sm text-text-secondary">Join the world of curated luxury.</p>
        </div>

        <div className="bg-surface-50/80 backdrop-blur-xl border border-line p-8 md:p-10">
          {error && (
            <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 text-red-400 font-sans text-sm text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Full Name</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("fullName")}
                  type="text"
                  placeholder="Your full name"
                  className="w-full bg-surface border border-line rounded-none px-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>
              {errors.fullName && <p className="text-red-400 text-xs mt-2">{errors.fullName.message}</p>}
            </div>

            <div>
              <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("email")}
                  type="email"
                  placeholder="your@email.com"
                  className="w-full bg-surface border border-line rounded-none px-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>
              {errors.email && <p className="text-red-400 text-xs mt-2">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="Min 8 chars, 1 upper, 1 lower, 1 number"
                  className="w-full bg-surface border border-line rounded-none pl-12 pr-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted hover:text-text transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-2">{errors.password.message}</p>}
            </div>

            <div>
              <label className="block font-sans text-xs tracking-widest uppercase text-text-secondary mb-2">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  {...register("confirmPassword")}
                  type="password"
                  placeholder="Repeat password"
                  className="w-full bg-surface border border-line rounded-none pl-12 py-4 text-text font-sans text-sm focus:outline-none focus:border-accent/50 transition-colors"
                />
              </div>
              {errors.confirmPassword && <p className="text-red-400 text-xs mt-2">{errors.confirmPassword.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-4 bg-text text-surface font-sans font-bold text-sm uppercase tracking-widest hover:bg-text/90 transition-colors flex items-center justify-center mt-8"
            >
              {isLoading ? "Creating..." : "Create Account"}
              {!isLoading && <ArrowRight className="w-4 h-4 ml-3" />}
            </button>
          </form>

          <div className="flex items-center gap-4 my-8">
            <div className="flex-1 h-[1px] bg-surface-200" />
            <span className="font-sans text-[10px] tracking-[0.2em] text-text-muted uppercase">Or</span>
            <div className="flex-1 h-[1px] bg-surface-200" />
          </div>

          <button
            onClick={handleGoogleSignup}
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
            Already have an account?{" "}
            <Link href="/auth/login" className="text-text hover:text-accent transition-colors border-b border-transparent hover:border-accent">
              Sign In
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
