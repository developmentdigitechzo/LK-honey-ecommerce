"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { IconButton } from "@astryxdesign/core/IconButton";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/brand/Logo";

type Mode = "login" | "signup" | "forgot" | "reset";

const GOOGLE_ERRORS: Record<string, string> = {
  google_config_missing: "Google sign-in is not set up yet. Please use email and password.",
  google_auth_cancelled: "Google sign-in was cancelled.",
  access_denied: "Google sign-in was cancelled.",
  token_exchange_failed: "Google sign-in could not be completed. Please try again.",
  profile_fetch_failed: "Google sign-in could not be completed. Please try again.",
};

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.56c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.77c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

/** Customer login, signup, forgot and reset password (existing /api/customers endpoints) + Google. */
export function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>("login");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [waOptIn, setWaOptIn] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
    if (err) setError(GOOGLE_ERRORS[err] || "Google sign-in failed. Please try again.");
  }, [searchParams]);

  // Coming back from Google with the Back button restores this page from the bfcache with the spinner on: reset it.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setLoading(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setSuccess(null);
  };

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || "Something went wrong. Please try again.");
    return data;
  };

  // Only a "signed in before" marker is kept in the browser (no profile data); the session is an httpOnly cookie.
  const remember = () => {
    try {
      localStorage.setItem("lk_user", "1");
    } catch {}
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const id = identifier.trim();

    if (mode === "login" && (!id || !password)) return setError("Enter your email or mobile number and password.");
    if (mode === "signup") {
      if (!fullName.trim()) return setError("Please enter your name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(id)) return setError("Please enter a valid email address.");
      if (phone && phone.length !== 10) return setError("Mobile number must be 10 digits.");
    }
    if ((mode === "signup" || mode === "reset") && password.length < 6) return setError("Password must be at least 6 characters.");
    if (mode === "forgot" && !id) return setError("Please enter your registered email address.");

    setLoading(true);
    try {
      if (mode === "login") {
        await post("/api/customers/login", { identifier: id, password });
        remember();
        setSuccess("Welcome back. Taking you to your account…");
        router.push("/account");
      } else if (mode === "signup") {
        await post("/api/customers", {
          name: fullName.trim(),
          email: id,
          password,
          ...(phone.length === 10 ? { phone, waOptIn } : {}),
        });
        remember();
        setSuccess("Account created. Taking you to your account…");
        router.push("/account");
      } else if (mode === "forgot") {
        const data = await post("/api/customers/forgot", { identifier: id });
        setSuccess(data.message || "If an account exists for this email, we've sent reset instructions.");
      } else {
        await post("/api/customers/reset", { token: resetToken, password });
        setSuccess("Password updated. You can now log in.");
        setPassword("");
        setResetToken(null);
        router.replace("/login");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const google = () => {
    setError(null);
    setLoading(true);
    window.location.href = "/api/auth/google";
  };

  const title = { login: "Welcome back", signup: "Create your account", forgot: "Reset your password", reset: "Choose a new password" }[mode];
  const passwordToggle = (
    <IconButton
      label={showPassword ? "Hide password" : "Show password"}
      variant="ghost"
      size="sm"
      icon={showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      onClick={() => setShowPassword((s) => !s)}
    />
  );

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="relative overflow-hidden rounded-3xl border border-champagne-500/55 bg-cream/95 p-5 shadow-med sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-honey-tint/80 blur-2xl" />
        <div className="relative flex flex-col gap-5">
          <Logo size="md" withWordmark showTagline href="/" />
          <div className="h-px bg-gradient-to-r from-honey/60 via-champagne-500/45 to-transparent" />
          <div className="flex flex-col gap-1">
            <h1 className="lk-display-2 text-ink">{title}</h1>
            <p className="m-0 text-sm leading-relaxed text-secondary">
            {mode === "forgot" ? "We'll email you a reset link." : `Track orders and check out faster at ${BRAND.shortName}.`}
            </p>
          </div>

          {(mode === "login" || mode === "signup") && (
            <SegmentedControl label="Sign in or sign up" value={mode} onChange={(v) => switchMode(v as Mode)} layout="fill">
              <SegmentedControlItem value="login" label="Log in" />
              <SegmentedControlItem value="signup" label="Sign up" />
            </SegmentedControl>
          )}

          {error && (
            <p role="alert" className="m-0 rounded-element bg-error-muted px-3 py-2 text-sm text-error-text">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="m-0 flex items-center gap-2 rounded-element bg-success-muted px-3 py-2 text-sm text-success-text">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              {success}
            </p>
          )}

          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {mode === "signup" && (
            <TextInput label="Full name" value={fullName} onChange={setFullName} autoComplete="name" startIcon={<User className="size-4" />} width="100%" />
          )}
          {mode !== "reset" && (
            <TextInput
              label={mode === "login" ? "Email or mobile number" : "Email"}
              type={mode === "login" ? "text" : "email"}
              value={identifier}
              onChange={setIdentifier}
              autoComplete={mode === "login" ? "username" : "email"}
              inputMode={mode === "login" ? "email" : "email"}
              startIcon={<Mail className="size-4" />}
              width="100%"
            />
          )}
          {mode === "signup" && (
            <>
              <TextInput
                label="Mobile number"
                type="tel"
                isOptional
                value={phone}
                onChange={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
                autoComplete="tel-national"
                inputMode="numeric"
                width="100%"
              />
              {phone.length === 10 && (
                <CheckboxInput label="Send order updates on WhatsApp" value={waOptIn} onChange={(v: boolean) => setWaOptIn(v)} />
              )}
            </>
          )}
          {mode !== "forgot" && (
            <span className="relative block">
              <TextInput
                label={mode === "reset" ? "New password" : "Password"}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={setPassword}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                description={mode === "login" ? undefined : "At least 6 characters"}
                startIcon={<Lock className="size-4" />}
                width="100%"
              />
              <span className="absolute bottom-1 right-1">{passwordToggle}</span>
            </span>
          )}
          {mode === "login" && (
            <button type="button" onClick={() => switchMode("forgot")} className="self-end text-sm font-medium text-honey-deep underline-offset-4 hover:underline">
              Forgot password?
            </button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            width="100%"
            isLoading={loading}
            label={{ login: "Log in", signup: "Create account", forgot: "Send reset link", reset: "Update password" }[mode]}
          />
          </form>

          {(mode === "login" || mode === "signup") && (
            <>
              <div className="flex items-center gap-3 text-xs text-secondary">
                <span className="h-px flex-1 bg-border" />
                or
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button label="Continue with Google" variant="secondary" size="lg" width="100%" icon={<GoogleGlyph />} onClick={google} isDisabled={loading} />
            </>
          )}

          {(mode === "forgot" || mode === "reset") && (
            <Button label="Back to log in" variant="ghost" onClick={() => switchMode("login")} />
          )}
        </div>
      </div>
      <p className="m-0 mt-4 text-center text-xs text-secondary">
        By continuing you agree to our{" "}
        <Link href="/terms-and-conditions" className="underline underline-offset-4">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy-policy" className="underline underline-offset-4">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
