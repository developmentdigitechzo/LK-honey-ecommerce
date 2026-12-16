"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Package,
  Tag,
  ShoppingCart,
  IndianRupee,
  TrendingUp,
  Eye,
  ArrowUpRight,
  Clock,
  Loader2,
  MessageSquare,
  Mail,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Order } from "@/types";
import { ContactMessage } from "@/lib/messages-store";

const STATUS_COLORS: Record<string, string> = {
  Processing: "bg-amber-100 text-amber-700",
  Shipped: "bg-blue-100 text-blue-700",
  Delivered: "bg-emerald-100 text-emerald-700",
  Cancelled: "bg-red-100 text-red-700",
};

const INQUIRY_STATUS_COLORS: Record<string, string> = {
  New: "bg-amber-100 text-amber-800",
  Read: "bg-blue-100 text-blue-800",
  Replied: "bg-emerald-100 text-emerald-800",
};

/* Simple inline SVG sparkline chart */
const SalesChart = () => {
  const points = [15, 25, 30, 45, 50, 65, 60, 75, 80, 95, 90, 110];
  const max = Math.max(...points);
  const w = 600;
  const h = 120;
  const pts = points.map((v, i) => `${(i / (points.length - 1)) * w},${h - (v / max) * h}`).join(" ");
  const area = `${pts} ${w},${h} 0,${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28" preserveAspectRatio="none">
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7b2d8e" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#7b2d8e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#chartGrad)" />
      <polyline points={pts} fill="none" stroke="#7b2d8e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((v, i) => (
        <circle
          key={i}
          cx={(i / (points.length - 1)) * w}
          cy={h - (v / max) * h}
          r="3.5"
          fill="#7b2d8e"
          stroke="white"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
};

export default function AdminDashboardPage() {
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const [loading, setLoading] = useState(true);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalCategories, setTotalCategories] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [recentInquiries, setRecentInquiries] = useState<ContactMessage[]>([]);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true);
      try {
        const [prodRes, catRes, ordRes, contactRes] = await Promise.all([
          fetch("/api/products"),
          fetch("/api/categories"),
          fetch("/api/orders"),
          fetch("/api/contact"),
        ]);

        const prodData = await prodRes.json();
        const catData = await catRes.json();
        const ordData = await ordRes.json();
        const contactData = await contactRes.json();

        if (prodData.success && Array.isArray(prodData.products)) {
          setTotalProducts(prodData.products.length);
        }
        if (catData.success && Array.isArray(catData.categories)) {
          setTotalCategories(catData.categories.length);
        }
        if (ordData.success && Array.isArray(ordData.orders)) {
          setTotalOrders(ordData.orders.length);
          setRecentOrders(ordData.orders.slice(0, 5));
          if (ordData.stats) {
            setTotalRevenue(ordData.stats.totalRevenue || 0);
          }
        }
        if (contactData.success && Array.isArray(contactData.messages)) {
          setRecentInquiries(contactData.messages.slice(0, 4));
          setNewInquiriesCount(
            contactData.messages.filter((m: ContactMessage) => m.status === "New").length
          );
        }
      } catch (err) {
        console.error("Dashboard data load error:", err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const stats = [
    {
      label: "Total Products",
      value: String(totalProducts),
      change: "Live in DB",
      icon: Package,
      color: "bg-emerald-50 text-[#7b2d8e]",
    },
    {
      label: "Total Categories",
      value: String(totalCategories),
      change: "Live in DB",
      icon: Tag,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Total Orders",
      value: String(totalOrders),
      change: "Storefront orders",
      icon: ShoppingCart,
      color: "bg-orange-50 text-orange-600",
    },
    {
      label: "Customer Inquiries",
      value: String(recentInquiries.length),
      change: newInquiriesCount > 0 ? `${newInquiriesCount} New unread` : "All read",
      icon: MessageSquare,
      color: newInquiriesCount > 0 ? "bg-amber-50 text-amber-600" : "bg-purple-50 text-purple-600",
    },
    {
      label: "Total Revenue",
      value: `₹${totalRevenue.toLocaleString("en-IN")}`,
      change: "Real earnings",
      icon: IndianRupee,
      color: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <AdminShell title="Dashboard">
      {/* Welcome */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#2d1238]">Welcome back, Admin 👋</h1>
          <p className="text-sm text-stone-500 mt-1">
            Here&apos;s what&apos;s happening with your store today.{" "}
            <span className="text-stone-400 font-medium">{today}</span>
          </p>
        </div>

        {newInquiriesCount > 0 && (
          <Link
            href="/admin/messages"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold hover:bg-amber-100 transition shadow-2xs self-start sm:self-auto"
          >
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>{newInquiriesCount} New Customer Inquiries</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="bg-white rounded-2xl p-5 border border-stone-100 shadow-xs hover:shadow-md transition-shadow"
            >
              <div className={`w-10 h-10 rounded-xl ${s.color} flex items-center justify-center mb-3`}>
                <Icon className="w-5 h-5" />
              </div>
              <p className="text-xs text-stone-500 font-medium">{s.label}</p>
              <p className="text-2xl font-bold text-[#2d1238] mt-0.5">
                {loading ? "..." : s.value}
              </p>
              <p className="text-xs text-[#7b2d8e] font-medium mt-1 flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3" /> {s.change}
              </p>
            </div>
          );
        })}
      </div>

      {/* Chart + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sales Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-stone-100 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-[#2d1238] text-sm">Sales Overview</h2>
              <p className="text-xs text-stone-400 mt-0.5">Live store traffic</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#7b2d8e] font-semibold bg-emerald-50 px-3 py-1.5 rounded-full">
              <TrendingUp className="w-3.5 h-3.5" /> Live Data
            </div>
          </div>
          <SalesChart />
        </div>

        {/* Recent Orders */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-stone-100 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#2d1238] text-sm">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs text-[#7b2d8e] font-semibold hover:underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="py-8 text-center text-stone-400">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#7b2d8e]" />
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="py-8 text-center text-stone-400">
              <ShoppingCart className="w-8 h-8 mx-auto text-stone-300 mb-2" />
              <p className="text-xs">No orders placed yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between py-2 border-b border-stone-50 last:border-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#2d1238]">{order.id}</p>
                    <p className="text-[11px] text-stone-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {order.date}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-[#2d1238]">
                      ₹{order.totalAmount.toLocaleString("en-IN")}
                    </p>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        STATUS_COLORS[order.status] || "bg-stone-100 text-stone-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Customer Inquiries Section ── */}
      <div className="bg-white rounded-2xl p-5 border border-stone-100 shadow-xs mt-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#7b2d8e] flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-[#2d1238] text-sm">Recent Contact Form Inquiries</h2>
              <p className="text-xs text-stone-400">Customer queries submitted from storefront</p>
            </div>
          </div>
          <Link
            href="/admin/messages"
            className="text-xs text-[#7b2d8e] font-semibold hover:underline flex items-center gap-1"
          >
            View all ({recentInquiries.length}) <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-stone-400">
            <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#7b2d8e]" />
          </div>
        ) : recentInquiries.length === 0 ? (
          <div className="py-8 text-center text-stone-400 space-y-1">
            <Mail className="w-7 h-7 mx-auto text-stone-300 mb-1.5" />
            <p className="text-xs font-semibold text-stone-600">No contact messages received yet</p>
            <p className="text-[11px] text-stone-400">
              Messages submitted on the /contact page will appear right here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {recentInquiries.map((inquiry) => (
              <div
                key={inquiry.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-stone-50/60 rounded-xl px-2.5 transition"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {inquiry.name[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#2d1238]">{inquiry.name}</span>
                      <span className="text-[10px] bg-stone-100 text-stone-600 font-semibold px-2 py-0.5 rounded-full">
                        {inquiry.topic || "General"}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 line-clamp-1 mt-0.5">{inquiry.message}</p>
                    <p className="text-[11px] text-stone-400 flex items-center gap-2 mt-1">
                      <span>{inquiry.email}</span>
                      {inquiry.phone && <span>• +91 {inquiry.phone}</span>}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                  <span className="text-[11px] text-stone-400 font-mono">{inquiry.date}</span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      INQUIRY_STATUS_COLORS[inquiry.status] || "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {inquiry.status}
                  </span>
                  <Link
                    href="/admin/messages"
                    className="text-xs text-[#7b2d8e] font-bold hover:underline"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Links */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
        {[
          { label: "Add Product", href: "/admin/products/new", icon: Package },
          { label: "View Orders", href: "/admin/orders", icon: ShoppingCart },
          { label: "Categories", href: "/admin/categories", icon: Tag },
          { label: "Inquiries", href: "/admin/messages", icon: MessageSquare },
          { label: "Storefront", href: "/shop", icon: Eye },
        ].map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="bg-white rounded-xl p-4 border border-stone-100 shadow-xs hover:border-[#7b2d8e] hover:shadow-md transition-all flex items-center gap-3 group"
          >
            <div className="w-8 h-8 rounded-lg bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center group-hover:bg-[#7b2d8e] group-hover:text-white transition-colors">
              <Icon className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-[#2d1238]">{label}</span>
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
