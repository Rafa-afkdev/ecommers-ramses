"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
// useRouter removed to prevent navigation race conditions
import { signUp, signIn, signInWithGoogle } from "@/lib/firebase";
import { serverSignup, getUser, getOrCreateProfile } from "@/actions/auth/actions";
import { User, Eye, EyeOff, Lock, Mail, Loader2 } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loadingMethod, setLoadingMethod] = useState<"email" | "google" | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const isLoading = !!loadingMethod;

  // Dynamic schema validation based on isRegister state
  const schema = isRegister
    ? z.object({
        name: z.string().min(2, { message: "Name must be at least 2 characters." }),
        email: z.string().email({ message: "Please enter a valid email address." }),
        password: z.string().min(6, { message: "Password must be at least 6 characters." }),
      })
    : z.object({
        name: z.string().optional(),
        email: z.string().email({ message: "Please enter a valid email address." }),
        password: z.string().min(6, { message: "Password must be at least 6 characters." }),
      });

  type AuthSchemaType = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AuthSchemaType>({
    resolver: zodResolver(schema),
  });

  const toggleMode = () => {
    setIsRegister(!isRegister);
    reset();
    setAuthError(null);
  };

  const onSubmit = async (data: AuthSchemaType) => {
    setLoadingMethod("email");
    setAuthError(null);
    try {
      if (isRegister) {
        // 1. Sign up with Firebase Auth
        const userCredential = await signUp({ email: data.email, password: data.password });
        const user = userCredential.user;

        if (user) {
          // 2. Set User Profile in Supabase (always "client" / "customer" for public sign up)
          const name = data.name || user.displayName || user.email?.split("@")[0] || "User";
          const userDoc = await serverSignup({
            firebaseUid: user.uid,
            email: user.email!,
            name: name,
          });

          // Set user_role cookie for middleware path protection
          document.cookie = `user_role=client; path=/; max-age=86400; SameSite=Strict`;

          // Save local session info
          localStorage.setItem("user", JSON.stringify({
            uid: user.uid,
            email: user.email,
            role: "client",
            name: userDoc.name,
            photoURL: userDoc.photoURL || user.photoURL || undefined,
          }));

          // Redirect client to homepage
          setIsRedirecting(true);
          window.location.href = "/";
        }
      } else {
        // Sign in with Firebase Auth
        const userCredential = await signIn({ email: data.email, password: data.password });
        const user = userCredential.user;

        if (user) {
          // 2. Fetch or Create User Profile from Supabase in a single call to optimize performance
          const name = user.displayName || user.email?.split("@")[0] || "User";
          const userDoc = await getOrCreateProfile({
            firebaseUid: user.uid,
            email: user.email!,
            name: name,
          });

          // Set user_role cookie for middleware path protection
          document.cookie = `user_role=${userDoc.role}; path=/; max-age=86400; SameSite=Strict`;

          // Save local session info
          localStorage.setItem("user", JSON.stringify({
            uid: user.uid,
            email: user.email,
            role: userDoc.role,
            name: userDoc.name,
            photoURL: userDoc.photoURL || user.photoURL || undefined,
          }));

          // 4. Redirect conditionally based on Role
          setIsRedirecting(true);
          if (userDoc.role === "admin") {
            window.location.href = "/admin";
          } else {
            window.location.href = "/";
          }
        }
      }
    } catch (error: any) {
      console.error("Authentication error:", error);
      setIsRedirecting(false);
      if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
        setAuthError("Invalid email or password. Please try again.");
      } else if (error.code === "auth/email-already-in-use") {
        setAuthError("This email address is already in use. Please try signing in.");
      } else {
        setAuthError(error.message || "An error occurred during authentication.");
      }
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoadingMethod("google");
    setAuthError(null);
    try {
      const userCredential = await signInWithGoogle();
      const user = userCredential.user;

      if (user) {
        // Fetch or Create User Profile from Supabase in a single call to optimize performance
        const name = user.displayName || user.email?.split("@")[0] || "User";
        const userDoc = await getOrCreateProfile({
          firebaseUid: user.uid,
          email: user.email!,
          name: name,
          photoURL: user.photoURL || undefined,
        });

        document.cookie = `user_role=${userDoc.role}; path=/; max-age=86400; SameSite=Strict`;

        localStorage.setItem("user", JSON.stringify({
          uid: user.uid,
          email: user.email,
          role: userDoc.role,
          name: userDoc.name,
          photoURL: userDoc.photoURL || user.photoURL || undefined,
        }));

        setIsRedirecting(true);
        if (userDoc.role === "admin") {
          window.location.href = "/admin";
        } else {
          window.location.href = "/";
        }
      }
    } catch (error: any) {
      console.error("Google Authentication error:", error);
      setIsRedirecting(false);
      setAuthError(error.message || "Failed to sign in with Google.");
    } finally {
      setLoadingMethod(null);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-50/40 via-slate-50 to-slate-100 text-slate-800 p-4 relative overflow-hidden font-sans">
      
      {/* Decorative Warm Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-amber-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-slate-400/5 blur-[120px] pointer-events-none" />

      {/* Login Card */}
      <Card className="w-full max-w-md bg-white border border-slate-200/80 p-8 rounded-2xl shadow-xl relative z-10 flex flex-col gap-6 transition-all duration-300">
        
        {/* Header with RacksProp Logo */}
        <CardHeader className="flex flex-col items-center text-center gap-2 p-0">
          <div className="relative w-14 h-14 mb-2 animate-bounce-slow">
            <Image
              src="/logo.png"
              alt="RacksProp"
              fill
              priority
              className="object-contain"
            />
          </div>
          <CardTitle className="text-3xl font-extrabold tracking-tight text-slate-900">
            {isRegister ? "Create Account" : "Welcome Back"}
          </CardTitle>
          <CardDescription className="text-sm text-slate-500">
            {isRegister ? "Sign up to start shopping on RacksProp" : "Sign in to your RacksProp account"}
          </CardDescription>
        </CardHeader>

        {/* Auth Error Display */}
        {authError && (
          <div className="p-3.5 rounded-xl bg-destructive/5 border border-destructive/20 text-destructive text-sm text-center font-medium animate-shake">
            {authError}
          </div>
        )}

        {/* Form Content */}
        <CardContent className="p-0">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            
            {/* Name Field (Sign Up only) */}
            {isRegister && (
              <div className="space-y-2 animate-slide-down">
                <Label htmlFor="name" className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Full Name
                </Label>
                <div className="relative group">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-slate-900 z-10" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="John Doe"
                    className="w-full bg-slate-50/50 border border-slate-200/80 rounded-xl h-12 pl-11 pr-4 text-sm text-slate-800 placeholder-slate-400 focus-visible:border-slate-800 focus-visible:ring-slate-900/5 transition-all"
                    {...register("name")}
                  />
                </div>
                {errors.name && (
                  <span className="text-xs text-destructive font-medium pl-1">
                    {errors.name.message}
                  </span>
                )}
              </div>
            )}

            {/* Email Field */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Email Address
              </Label>
              <div className="relative group">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-slate-900 z-10" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  className="w-full bg-slate-50/50 border border-slate-200/80 rounded-xl h-12 pl-11 pr-4 text-sm text-slate-800 placeholder-slate-400 focus-visible:border-slate-800 focus-visible:ring-slate-900/5 transition-all"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <span className="text-xs text-destructive font-medium pl-1">
                  {errors.email.message}
                </span>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Password
                </Label>
              </div>
              <div className="relative group">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 transition-colors group-focus-within:text-slate-900 z-10" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="w-full bg-slate-50/50 border border-slate-200/80 rounded-xl h-12 pl-11 pr-11 text-sm text-slate-800 placeholder-slate-400 focus-visible:border-slate-800 focus-visible:ring-slate-900/5 transition-all"
                  {...register("password")}
                />
                <button
                  type="button"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer z-10"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (
                <span className="text-xs text-destructive font-medium pl-1">
                  {errors.password.message}
                </span>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full mt-6 !bg-slate-900 hover:!bg-slate-800 text-white font-bold h-12 rounded-xl shadow-md shadow-slate-900/10 hover:shadow-lg hover:shadow-slate-900/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
            >
              {loadingMethod === "email" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {isRegister ? "Creating account..." : "Signing in..."}
                </>
              ) : (
                isRegister ? "Sign Up" : "Sign In"
              )}
            </Button>

            {/* Divider */}
            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-4 text-xs text-slate-400 font-medium uppercase tracking-wider">Or continue with</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>

            {/* Google Sign In Button */}
            <Button
              type="button"
              variant="outline"
              disabled={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold h-12 rounded-xl flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50"
            >
              {loadingMethod === "google" ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                  Signing in with Google...
                </>
              ) : (
                <>
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#EA4335"
                      d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.54 15.01 1 12 1 7.24 1 3.21 3.73 1.24 7.72l3.85 2.99C6.01 7.29 8.76 5.04 12 5.04z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.29 1.48-1.14 2.73-2.4 3.58l3.73 2.89c2.18-2.01 3.7-4.99 3.7-8.62z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.09 13.9c-.24-.72-.37-1.49-.37-2.27s.13-1.55.37-2.27L1.24 6.37C.45 7.97 0 9.77 0 11.63s.45 3.66 1.24 5.26l3.85-2.99z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.73-2.89c-1.1.74-2.5 1.18-4.23 1.18-3.24 0-5.99-2.25-6.97-5.28l-3.85 2.99C3.21 20.27 7.24 23 12 23z"
                    />
                  </svg>
                  Google
                </>
              )}
            </Button>
          </form>
        </CardContent>

        {/* Toggle Mode */}
        <div className="text-center text-sm text-slate-500 mt-2">
          {isRegister ? (
            <p>
              Already have an account?{" "}
              <button
                type="button"
                onClick={toggleMode}
                className="text-slate-900 hover:text-black font-bold hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </p>
          ) : (
            <p>
              Don&apos;t have an account?{" "}
              <button
                type="button"
                onClick={toggleMode}
                className="text-slate-900 hover:text-black font-bold hover:underline cursor-pointer"
              >
                Sign Up
              </button>
            </p>
          )}
        </div>

        {/* Footer Hint */}
        

      </Card>

      {/* Modern glassmorphism transition overlay for redirection feedback */}
      {isRedirecting && (
        <div className="absolute inset-0 bg-white/85 backdrop-blur-md z-50 flex flex-col items-center justify-center gap-4 transition-all duration-300">
          <div className="relative w-16 h-16 mb-2 animate-bounce-slow">
            <Image
              src="/logo.png"
              alt="RacksProp"
              fill
              className="object-contain"
            />
          </div>
          <div className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-slate-900" />
            <p className="text-sm font-semibold text-slate-700 animate-pulse">
              Redirigiendo...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
