import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import type { Metadata } from "next";
import LoginContent from "./LoginContent";

export const metadata: Metadata = {
  title: "Sign In | Grablt",
  description: "Sign in to your Grablt account to access your orders and profile.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-accent animate-spin" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
