"use client";
import React, { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Search,
  Mail,
  Phone,
  ShoppingCart,
  Eye,
  Trash2,
  X,
  CheckCircle,
  Users,
  Loader2,
  RefreshCw,
  Calendar,
  IndianRupee,
  MapPin,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Customer } from "@/types";

const STATUS_COLORS: Record<string, string> = {
  Active: "bg-emerald-100 text-emerald-800 border-emerald-200",
  New: "bg-blue-100 text-blue-800 border-blue-200",
  VIP: "bg-purple-100 text-purple-800 border-purple-200",
  Inactive: "bg-stone-100 text-stone-600 border-stone-200",
};

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/customers");
      const data = await res.json();
      if (data.success && Array.isArray(data.customers)) {
        setCustomers(data.customers);
      }
    } catch (err) {
      console.error("Failed to fetch customers:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(""), 3500);
  };

  /* ── Update customer status ── */
  const handleUpdateStatus = async (id: string, newStatus: Customer["status"]) => {
    setUpdatingStatus(true);
    try {
      const res = await fetch("/api/customers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: newStatus }),
      });
      const data = await res.json();
      if (data.success && data.customer) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
        );
        if (selectedCustomer?.id === id) {
          setSelectedCustomer({ ...selectedCustomer, status: newStatus });
        }
        showToast(`Status updated to ${newStatus}`);
      } else {
        alert("Failed to update status: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Update error:", err);
      alert("Failed to update status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  /* ── Delete customer ── */
  const handleDeleteCustomer = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete customer "${name}"?`)) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/customers?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setCustomers((prev) => prev.filter((c) => c.id !== id));
        if (selectedCustomer?.id === id) {
          setSelectedCustomer(null);
        }
        showToast(`Customer "${name}" deleted from database.`);
      } else {
        alert("Failed to delete customer: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Failed to delete customer.");
    } finally {
      setDeletingId(null);
    }
  };

  /* ── Filter customers ── */
  const filtered = customers.filter((c) => {
    const s = search.toLowerCase();
    const matchSearch =
      c.name.toLowerCase().includes(s) ||
      c.email.toLowerCase().includes(s) ||
      (c.phone && c.phone.toLowerCase().includes(s));

    const matchStatus = statusFilter === "All Status" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Dynamic counts
  const totalCount = customers.length;
  const activeCount = customers.filter((c) => c.status === "Active").length;
  const vipCount = customers.filter((c) => c.status === "VIP").length;
  const newCount = customers.filter((c) => c.status === "New").length;

  // Pagination
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedCustomers = filtered.slice(startIndex, endIndex);

  const paginationItems: (number | string)[] = (() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    if (validCurrentPage <= 3) return [1, 2, 3, "...", totalPages];
    if (validCurrentPage >= totalPages - 2) return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    return [1, "...", validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, "...", totalPages];
  })();

  return (
    <AdminShell title="Customers">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1c0a22] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 border border-emerald-500/30 text-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#2d1238]">Customers</h1>
          <p className="text-sm text-stone-500">
            View and manage your registered store customer base.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchCustomers}
            title="Refresh Customers"
            className="p-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#7b2d8e]" : ""}`} />
          </button>
          <div className="flex items-center gap-2 text-sm text-stone-600 bg-white border border-stone-200 rounded-xl px-4 py-2 shadow-xs">
            <span className="font-bold text-[#7b2d8e]">{totalCount}</span> total customers
          </div>
        </div>
      </div>

      {/* Live Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total", value: totalCount, color: "text-[#7b2d8e]" },
          { label: "Active", value: activeCount, color: "text-emerald-600" },
          { label: "VIP", value: vipCount, color: "text-purple-600" },
          { label: "New", value: newCount, color: "text-blue-600" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border border-stone-100 shadow-xs">
            <p className="text-xs text-stone-500 font-medium">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Search and Status Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-stone-200 bg-white focus:outline-none focus:border-[#7b2d8e] transition"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3 py-2 text-sm rounded-lg border border-stone-200 bg-white text-stone-600 focus:outline-none focus:border-[#7b2d8e]"
        >
          <option>All Status</option>
          <option>Active</option>
          <option>VIP</option>
          <option>New</option>
          <option>Inactive</option>
        </select>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl border border-stone-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#7b2d8e]" />
            <span className="text-sm">Loading customers from database...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-stone-400">
            <Users className="w-12 h-12 text-stone-300 mx-auto mb-2" />
            <p className="font-semibold text-stone-700 text-base mb-1">
              {customers.length === 0 ? "No registered customers yet" : "No customers matching search"}
            </p>
            <p className="text-xs text-stone-400 max-w-sm mx-auto mb-5">
              {customers.length === 0
                ? "When users create an account on the storefront (/login), their profile will appear here immediately."
                : "Try clearing your search query or filter."}
            </p>
            {customers.length === 0 && (
              <Link
                href="/login"
                target="_blank"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7b2d8e] text-white text-xs font-bold shadow-md hover:bg-[#5e2170] transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Test Customer Sign Up
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-100 bg-stone-50">
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Orders
                  </th>
                  <th className="text-right text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Total Spent
                  </th>
                  <th className="text-left text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Joined
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-center text-xs font-semibold text-stone-500 px-4 py-3 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {paginatedCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center font-bold text-sm shrink-0 border border-[#7b2d8e]/20">
                          {c.name ? c.name[0].toUpperCase() : "U"}
                        </div>
                        <div>
                          <button
                            onClick={() => setSelectedCustomer(c)}
                            className="font-semibold text-[#2d1238] hover:text-[#7b2d8e] transition-colors text-left"
                          >
                            {c.name}
                          </button>
                          <p className="text-[11px] text-stone-400">ID: {c.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-stone-700 flex items-center gap-1.5 text-xs">
                        <Mail className="w-3 h-3 text-stone-400" /> {c.email}
                      </p>
                      {c.phone && (
                        <p className="text-stone-400 flex items-center gap-1.5 text-xs mt-0.5">
                          <Phone className="w-3 h-3 text-stone-400" /> {c.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex flex-col items-center gap-1">
                        <span className="inline-flex items-center gap-1 font-semibold text-stone-700 bg-stone-100 px-2.5 py-0.5 rounded-md text-xs">
                          <ShoppingCart className="w-3 h-3 text-stone-400" /> {c.orders || 0}
                        </span>
                        {c.cartItems && c.cartItems.length > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#7b2d8e] bg-[#f8edf5] border border-[#e7cde2] px-2 py-0.5 rounded-full text-[10px]">
                            {c.cartItems.reduce((s, i) => s + (Number(i.quantity) || 1), 0)} in cart
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#7b2d8e] text-right whitespace-nowrap">
                      ₹{(c.spent || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-stone-500 text-xs whitespace-nowrap">
                      {c.joined}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <select
                        value={c.status}
                        onChange={(e) => handleUpdateStatus(c.id, e.target.value as Customer["status"])}
                        className={`text-xs px-2.5 py-1 rounded-full font-semibold border cursor-pointer focus:outline-none transition-colors ${
                          STATUS_COLORS[c.status] || "bg-stone-100 text-stone-700"
                        }`}
                      >
                        <option value="Active">Active</option>
                        <option value="VIP">VIP</option>
                        <option value="New">New</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedCustomer(c)}
                          title="View Customer Profile"
                          className="p-1.5 rounded-lg hover:bg-emerald-50 text-stone-500 hover:text-[#7b2d8e] transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCustomer(c.id, c.name)}
                          disabled={deletingId === c.id}
                          title="Delete Customer"
                          className="p-1.5 rounded-lg hover:bg-red-50 text-stone-400 hover:text-red-500 transition-colors"
                        >
                          {deletingId === c.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!loading && filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <span>
              Showing {startIndex + 1}–{endIndex} of {totalFiltered} customers
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={validCurrentPage <= 1}
                className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {paginationItems.map((n, idx) =>
                typeof n === "number" ? (
                  <button
                    key={n}
                    onClick={() => setCurrentPage(n)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition ${
                      n === validCurrentPage
                        ? "bg-[#7b2d8e] text-white shadow-xs"
                        : "hover:bg-stone-100 text-stone-600"
                    }`}
                  >
                    {n}
                  </button>
                ) : (
                  <span key={`dots-${idx}`} className="w-5 text-center text-xs text-stone-400 font-bold select-none">
                    ...
                  </span>
                )
              )}
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={validCurrentPage >= totalPages}
                className="p-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ──────────────────────────────────────────────────────────
          CUSTOMER DETAILS MODAL
      ────────────────────────────────────────────────────────── */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[88vh] overflow-hidden shadow-2xl border border-stone-200 flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-5 bg-[#330e3c] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 flex items-center justify-center text-lg font-bold">
                  {selectedCustomer.name[0].toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{selectedCustomer.name}</h2>
                  <p className="text-xs text-emerald-200/80 font-mono">ID: {selectedCustomer.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
                <div>
                  <span className="text-stone-400 block text-[11px]">Total Orders Placed</span>
                  <span className="font-bold text-stone-800 text-sm flex items-center gap-1 mt-0.5">
                    <ShoppingCart className="w-3.5 h-3.5 text-[#7b2d8e]" /> {selectedCustomer.orders || 0} orders
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block text-[11px]">Lifetime Spend</span>
                  <span className="font-bold text-[#7b2d8e] text-sm flex items-center gap-0.5 mt-0.5">
                    ₹{(selectedCustomer.spent || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              {/* Contact Information */}
              <div className="space-y-2 border border-stone-200/80 p-4 rounded-2xl bg-white">
                <span className="text-xs font-bold text-stone-800 block uppercase tracking-wider text-[10px]">
                  Contact Information
                </span>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between py-1 border-b border-stone-100">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#7b2d8e]" /> Email Address:
                    </span>
                    <span className="font-semibold text-stone-800">{selectedCustomer.email}</span>
                  </div>
                  <div className="flex items-center justify-between py-1 border-b border-stone-100">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#7b2d8e]" /> Phone:
                    </span>
                    <span className="font-semibold text-stone-800">
                      {selectedCustomer.phone || "Not provided"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#7b2d8e]" /> Joined Store:
                    </span>
                    <span className="font-semibold text-stone-800">{selectedCustomer.joined}</span>
                  </div>
                </div>
              </div>

              {/* Delivery Address */}
              {selectedCustomer.address && (
                <div className="border border-stone-200/80 p-4 rounded-2xl bg-white space-y-1">
                  <span className="text-xs font-bold text-stone-800 block uppercase tracking-wider text-[10px]">
                    Delivery Address
                  </span>
                  <p className="text-stone-600 whitespace-pre-line leading-relaxed">
                    {selectedCustomer.address}
                  </p>
                </div>
              )}

              {/* Live Synced Cart */}
              <div className="border border-[#e7cde2] p-4 rounded-2xl bg-[#fdf7fc] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#7b2d8e] flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Current Cart ({(selectedCustomer.cartItems || []).reduce((s, i) => s + (Number(i.quantity) || 1), 0)} items)
                  </span>
                  {selectedCustomer.cartUpdatedAt && (
                    <span className="text-[10px] text-stone-400">
                      Updated {new Date(selectedCustomer.cartUpdatedAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>

                {selectedCustomer.cartItems && selectedCustomer.cartItems.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {selectedCustomer.cartItems.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.selectedWeight || ""}-${idx}`}
                        className="flex items-center justify-between gap-2.5 bg-white p-2.5 rounded-xl border border-[#ecd3de]/80"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-9 h-9 rounded-lg object-cover border border-stone-200 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-800 truncate text-xs">{item.name}</p>
                            <p className="text-[11px] text-stone-500">
                              {item.selectedWeight ? `${item.selectedWeight} · ` : ""}Qty: {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-[#6c1d4a] text-xs shrink-0">
                          ₹{((Number(item.unitPrice) || 0) * (Number(item.quantity) || 1)).toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-stone-500">Cart is currently empty.</p>
                )}
              </div>

              {/* Status Selector */}
              <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-200/60 flex items-center justify-between">
                <div>
                  <span className="font-bold text-emerald-950 block text-xs">Customer Status</span>
                  <span className="text-[11px] text-emerald-800">
                    Control VIP, Active or Inactive flags
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedCustomer.status}
                    onChange={(e) => handleUpdateStatus(selectedCustomer.id, e.target.value as Customer["status"])}
                    disabled={updatingStatus}
                    className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-white font-bold text-xs text-stone-800 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="VIP">VIP</option>
                    <option value="New">New</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                  {updatingStatus && <Loader2 className="w-4 h-4 animate-spin text-[#7b2d8e]" />}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="px-5 py-2 rounded-xl bg-[#7b2d8e] text-white text-xs font-bold hover:bg-[#5e2170] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
