"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Sparkles as Leaf,
  Truck,
  Heart,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface LoginClientProps {
  siteImages?: Record<string, string>;
}

export const LoginClient: React.FC<LoginClientProps> = ({ siteImages }) => {
  const cardImage = siteImages?.login_card_image || "/images/zuhi/cat-modal-hijabs.svg";
  const bgBanner = siteImages?.login_bg_banner || "/images/zuhi/banner-slide-1.svg";

  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode: 'login' | 'signup' | 'forgot'
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "reset">("login");
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Form Fields
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [signupWa, setSignupWa] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Listen for OAuth error callbacks
  useEffect(() => {
    const token = searchParams?.get("reset");
    if (token) {
      setResetToken(token);
      setMode("reset");
      fetch("/api/customers/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, check: true }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (!d.success) setError("This reset link is invalid or has expired. Please request a new one.");
        })
        .catch(() => {});
    }

    const err = searchParams?.get("error");
    if (err === "google_config_missing") {
      setError(
        "Google Client ID & Secret are not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your .env.local file."
      );
    } else if (err === "google_auth_cancelled" || err === "access_denied") {
      setError("Google sign-in was cancelled.");
    } else if (err === "token_exchange_failed" || err === "profile_fetch_failed") {
      setError("Google authentication could not be completed. Please try again.");
    } else if (err) {
      setError("An error occurred during Google sign-in. Please try again.");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (mode === "login") {
      if (!identifier.trim()) {
        setError("Please enter your email address or mobile number.");
        return;
      }
      if (!password) {
        setError("Please enter your password.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/customers/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: identifier.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || "Login failed. Please check your credentials.");
          return;
        }

        setSuccessMessage("Logged in successfully! Welcome back to Zuhi Hijabs.");
        if (typeof window !== "undefined") {
          localStorage.setItem("zuhi_user", JSON.stringify(data.customer));
        }
        setTimeout(() => {
          router.push("/account");
        }, 1000);
      } catch (err: any) {
        console.error("Login error:", err);
        setError("An error occurred during login. Please try again.");
      } finally {
        setLoading(false);
      }
    } else if (mode === "signup") {
      if (!fullName.trim()) {
        setError("Please enter your full name.");
        return;
      }
      if (!identifier.trim()) {
        setError("Please enter a valid email address.");
        return;
      }
      if (!password || password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: fullName.trim(),
            email: identifier.trim(),
            password,
            ...(signupPhone.length === 10 ? { phone: signupPhone, waOptIn: signupWa } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || "Failed to create account.");
          return;
        }

        setSuccessMessage("Account created successfully! Welcome to the Zuhi family.");
        if (typeof window !== "undefined") {
          localStorage.setItem("zuhi_user", JSON.stringify(data.customer));
        }
        setTimeout(() => {
          router.push("/account");
        }, 1200);
      } catch (err: any) {
        console.error("Signup error:", err);
        setError("An error occurred during account creation. Please try again.");
      } finally {
        setLoading(false);
      }
    } else if (mode === "forgot") {
      if (!identifier.trim()) {
        setError("Please enter your registered email address.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/customers/forgot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: identifier.trim() }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || "Could not send the reset link. Please try again.");
          return;
        }
        setSuccessMessage(data.message || "If an account exists for this email, reset instructions have been sent.");
      } catch {
        setError("Could not send the reset link. Please try again.");
      } finally {
        setLoading(false);
      }
    } else if (mode === "reset") {
      if (!password || password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/customers/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: resetToken, password }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || "Could not reset the password.");
          return;
        }
        setSuccessMessage("Password updated! You can now log in with your new password.");
        setPassword("");
        setTimeout(() => {
          setMode("login");
          setSuccessMessage(null);
          setResetToken(null);
          router.replace("/login");
        }, 2500);
      } catch {
        setError("Could not reset the password. Please try again.");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSocialLogin = (provider: "Google" | "Apple") => {
    setError(null);
    if (provider === "Google") {
      setLoading(true);
      window.location.href = "/api/auth/google";
      return;
    }
  };

  return (
    <div className="w-full bg-[#fdf8fa]">
      {/* ========================================================
          1. TOP BANNER (Full-Bleed Panoramic Background)
         ======================================================== */}
      <section className="relative w-full overflow-hidden bg-[#1a120c] border-b border-[#3d2c1e] py-10 sm:py-14 lg:py-16 min-h-[280px] sm:min-h-[320px] lg:min-h-[340px] flex items-center">
        {/* Full Panoramic Background Image covering edge-to-edge */}
        <div className="absolute inset-0 z-0">
          <Image
            src={bgBanner}
            alt="Zuhi Hijabs banner"
            fill
            priority
            className="object-cover object-center"
            sizes="100vw"
          />
          {/* Smooth left-to-right vignette ensuring 100% text contrast over rustic wood */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#2d1238]/80 via-[#4a1d5c]/45 via-48% to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2d1238]/80 via-transparent to-transparent pointer-events-none" />
        </div>

        {/* Content Container on Left Side */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-xl text-left space-y-2.5">
            <span className="inline-block text-[11px] sm:text-xs uppercase tracking-[0.24em] font-bold text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
              Welcome Back
            </span>

            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl lg:text-[44px] font-bold text-white tracking-tight leading-[1.12] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              Login to <br className="hidden sm:inline" />
              <span className="text-[#fcd34d] drop-shadow-[0_2px_10px_rgba(252,211,77,0.35)]">Your Account</span>
            </h1>

            <p className="text-xs sm:text-sm text-stone-200 max-w-md leading-relaxed font-normal drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              Access your orders, track your deliveries and save your favourite styles.
            </p>

            {/* 3 Horizontal Benefit Badges with Dividers */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs text-stone-200 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="p-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                  <Leaf className="w-3.5 h-3.5" />
                </span>
                <span className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">Exclusive Offers</span>
              </div>

              <span className="text-stone-500 hidden sm:inline">|</span>

              <div className="flex items-center gap-1.5">
                <span className="p-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                  <Truck className="w-3.5 h-3.5" />
                </span>
                <span className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">Faster Checkout</span>
              </div>

              <span className="text-stone-500 hidden sm:inline">|</span>

              <div className="flex items-center gap-1.5">
                <span className="p-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                  <Heart className="w-3.5 h-3.5" />
                </span>
                <span className="drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">Personalized Experience</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          2. COMPACT SPLIT LOGIN CARD (Tight Spacing, No Dead Space)
         ======================================================== */}
      <section className="py-6 sm:py-8 lg:py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl sm:max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-3xl shadow-[0_10px_35px_-8px_rgba(123,45,142,0.08)] border-2 border-[#efd9ea] overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 min-h-[460px] sm:min-h-[500px]">
            {/* Left Column (5 Cols): Hijab photo & tagline */}
            <div className="relative md:col-span-5 bg-[#f8f6f0] min-h-[240px] md:min-h-[500px] overflow-hidden flex flex-col justify-between border-b md:border-b-0 md:border-r border-stone-200/80">
              {/* Seamless hijab photograph */}
              <Image
                src={cardImage}
                alt="Zuhi Hijabs satin collection"
                fill
                priority
                className="object-cover object-top"
                sizes="(max-width: 768px) 100vw, 380px"
              />

              {/* Vector-Sharp Typography on Top-Right of Image */}
              <div className="relative z-10 p-6 sm:p-7 select-none text-right">
                <p className="font-handwriting text-3xl sm:text-[36px] font-bold text-[#6c1d4a] tracking-wide leading-tight drop-shadow-[0_1px_8px_rgba(255,255,255,0.9)]">
                  Modest Style,
                </p>
                <p className="font-handwriting text-3xl sm:text-[36px] font-bold text-[#6c1d4a] tracking-wide leading-tight flex items-center justify-end gap-1.5 drop-shadow-[0_1px_8px_rgba(255,255,255,0.9)]">
                  Everyday Grace <span className="text-xl">♡</span>
                </p>
              </div>
            </div>

            {/* Right Column (7 Cols): Clean, Compact Auth Form */}
            <div className="md:col-span-7 p-6 sm:p-8 lg:p-9 flex flex-col justify-center bg-white">
              {/* Tab Selector: Sign In vs Create Account */}
              <div className="flex bg-stone-100 p-1 rounded-xl mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMessage(null);
                    setMode("login");
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mode === "login"
                      ? "bg-[#7b2d8e] text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Sign In (Login)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMessage(null);
                    setMode("signup");
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    mode === "signup"
                      ? "bg-[#7b2d8e] text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  Create Account (Sign Up)
                </button>
              </div>

              {/* Form Heading */}
              <div className="mb-5 sm:mb-6">
                <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-[#2d1238] tracking-tight">
                  {mode === "login"
                    ? "Sign In to Zuhi Hijabs"
                    : mode === "signup"
                    ? "Create Your Account"
                    : mode === "reset"
                    ? "Set a New Password"
                    : "Reset Your Password"}
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  {mode === "login"
                    ? "Enter your registered email and password to access your dashboard."
                    : mode === "signup"
                    ? "Join Zuhi Hijabs to track orders, manage cart, and save wishlist."
                    : mode === "reset"
                    ? "Choose a new password (at least 6 characters) for your account."
                    : "Enter your registered email to receive a reset link."}
                </p>
              </div>

              {/* Feedback Alerts */}
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {successMessage && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#7b2d8e] text-xs flex items-center gap-2 animate-fade-in font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#7b2d8e]" />
                  <span>{successMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Full Name Field (Only in SignUp Mode) */}
                {mode === "signup" && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                      Full Name
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <User className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your name"
                        className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                      />
                    </div>
                  </div>
                )}
                {mode === "signup" && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                      Mobile number <span className="normal-case font-normal text-stone-400">(optional)</span>
                    </label>
                    <div className="flex rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all overflow-hidden">
                      <span className="px-3 flex items-center text-xs sm:text-sm font-semibold text-stone-500 border-r border-stone-200">+91</span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={signupPhone}
                        onChange={(e) => setSignupPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        placeholder="10-digit mobile"
                        className="flex-1 min-w-0 px-3 py-2.5 text-base sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none"
                      />
                    </div>
                    {signupPhone.length === 10 && (
                      <label className="mt-2 flex items-start gap-2 text-[11px] sm:text-xs text-stone-600 cursor-pointer">
                        <input type="checkbox" checked={signupWa} onChange={(e) => setSignupWa(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#7b2d8e]" />
                        Send me new arrivals, offers and my welcome gift on WhatsApp. Reply STOP anytime.
                      </label>
                    )}
                  </div>
                )}

                {/* Email / Mobile Field */}
                {mode !== "reset" && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                    Email Address / Mobile Number
                  </label>
                  <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (/^\d+$/.test(val)) {
                          setIdentifier(val.slice(0, 10));
                        } else {
                          setIdentifier(val);
                        }
                      }}
                      placeholder="Email Address / 10-digit Mobile"
                      className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                    />
                  </div>
                </div>
                )}

                {/* Password Field */}
                {mode !== "forgot" && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1 uppercase tracking-wider">
                      Password
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        className="w-full pl-10 pr-11 py-2.5 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-600 transition-colors"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Remember Me & Forgot Password Row */}
                {mode === "login" && (
                  <div className="flex items-center justify-between pt-0.5 pb-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-stone-300 text-[#7b2d8e] focus:ring-[#7b2d8e] accent-[#7b2d8e] cursor-pointer"
                      />
                      <span className="text-xs text-stone-600">Remember Me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMessage(null);
                        setMode("forgot");
                      }}
                      className="text-xs font-medium text-stone-500 hover:text-[#7b2d8e] transition-colors"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}

                {/* Submit Action Button */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-6 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] active:bg-[#391043] text-white font-semibold text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-2 shadow-sm hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed group mt-2"
                >
                  {loading ? (
                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === "login"
                          ? "Login"
                          : mode === "signup"
                          ? "Create Account"
                          : mode === "reset"
                          ? "Update Password"
                          : "Send Reset Link"}
                      </span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </>
                  )}
                </button>
              </form>

              {/* OR Divider */}
              {mode !== "forgot" && mode !== "reset" && (
                <>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-stone-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-white px-3 text-stone-400 font-semibold">OR</span>
                    </div>
                  </div>

                  {/* Social Buttons */}
                  <div>
                    <button
                      type="button"
                      onClick={() => handleSocialLogin("Google")}
                      className="w-full py-2.5 px-4 rounded-xl border border-stone-200 hover:border-stone-300 hover:bg-stone-50/80 transition-colors flex items-center justify-center gap-2.5 text-xs font-semibold text-stone-700 shadow-2xs cursor-pointer"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                        />
                        <path
                          fill="#9134A8"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>
                  </div>
                </>
              )}

              {/* Mode Switcher */}
              <div className="mt-5 text-center text-xs text-stone-500">
                {mode === "login" ? (
                  <p>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMessage(null);
                        setMode("signup");
                      }}
                      className="font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] underline underline-offset-4 transition-colors"
                    >
                      Sign Up
                    </button>
                  </p>
                ) : mode === "signup" ? (
                  <p>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMessage(null);
                        setMode("login");
                      }}
                      className="font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] underline underline-offset-4 transition-colors"
                    >
                      Log In
                    </button>
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMessage(null);
                      setMode("login");
                    }}
                    className="font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] underline underline-offset-4 transition-colors"
                  >
                    Back to Login
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
