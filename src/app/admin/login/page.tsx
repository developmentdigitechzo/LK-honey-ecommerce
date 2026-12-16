"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Lock, Mail, Eye, EyeOff, AlertCircle } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";

export default function AdminLoginPage() {
  const { login } = useAdminAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        window.location.href = "/admin/dashboard";
        return;
      }
      setError(data?.error || "Invalid email or password. Please try again.");
    } catch {
      setError("Unable to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1c0a22] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_#7b2d8e/20,_transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_#c2287a/10,_transparent_60%)]" />
      <div className="absolute inset-0 opacity-[0.04] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="relative z-10 w-full max-w-md">
        {/* ── Official Full Logo Header ── */}
        <div className="flex flex-col items-center mb-8">
          <Link href="/" className="inline-block transition-transform duration-300 hover:scale-[1.03]">
            <Image
              src="/images/logo-white.png"
              alt="Zuhi Hijabs Logo"
              width={260}
              height={90}
              priority
              className="h-16 sm:h-20 w-auto object-contain drop-shadow-[0_4px_24px_rgba(177,39,111,0.4)]"
            />
          </Link>
          <div className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#7b2d8e]/20 border border-[#7b2d8e]/40 text-xs text-[#d58fc0] font-medium tracking-wide">
            Admin Dashboard
          </div>
        </div>

        {/* Card */}
        <div className="bg-[#280f2e]/80 backdrop-blur-xl border border-[#7b2d8e]/30 rounded-3xl p-8 shadow-[0_24px_80px_rgba(0,0,0,0.5)]">
          <h2 className="text-xl font-bold text-white mb-1">Welcome back</h2>
          <p className="text-sm text-[#d58fc0] mb-6">Sign in to manage your store</p>

          {error && (
            <div className="mb-4 flex items-center gap-2 text-red-400 text-xs bg-red-950/40 border border-red-800/40 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-[#c1a5c8] mb-1.5 uppercase tracking-wider">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7d4e8a]" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#26162a] border border-[#442a4a] text-white text-sm placeholder-[#7d4e8a] focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/20 transition-all"
                  placeholder="Enter admin email"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-[#c1a5c8] mb-1.5 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7d4e8a]" />
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-12 py-3 rounded-xl bg-[#26162a] border border-[#442a4a] text-white text-sm placeholder-[#7d4e8a] focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/20 transition-all"
                  placeholder="••••••••"
                />
                <button type="button" onClick={() => setShowPw(p => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#7d4e8a] hover:text-[#d58fc0] transition-colors">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-semibold text-sm transition-all shadow-[0_4px_16px_rgba(123,45,142,0.4)] hover:shadow-[0_6px_24px_rgba(123,45,142,0.5)] disabled:opacity-60 mt-2 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : "Sign In to Admin"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
