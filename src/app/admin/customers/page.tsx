"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/admin/Toast";

interface ReengagementClient {
  id: number;
  name: string;
  phone: string;
  lastVisit: string;
  daysSince: number;
  daysOverdue: number;
  hasPattern: boolean;
  avgGapDays: number;
  visitCount: number;
  commonService: string;
  message: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  surname: string | null;
  house_no: string | null;
  society: string | null;
  notes: string | null;
  created_at: string;
  total_spent?: number;
  visit_count?: number;
  last_visit?: string | null;
  has_account?: number; // 1 if registered, 0 if guest-only
}

interface CustomerDetail {
  customer: Customer;
  bills: Array<{
    id: number;
    service_name: string;
    service_charge: number;
    discount: number;
    total: number;
    payment_method: string;
    payment_status: string;
    amount_paid: number | null;
    created_at: string;
  }>;
  bookingHistory: Array<{
    group_id: number;
    date: string;
    time: string;
    status: string;
    service_names: string;
    total: number;
    discount: number;
  }>;
  stats: {
    totalSpent: number;
    totalVisits: number;
    totalDiscount: number;
    lastVisit: string | null;
  };
}

export default function CustomersPage() {
  const [tab, setTab] = useState<"all" | "reengagement">("all");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [showAdd, setShowAdd] = useState(false);
  const [reengagementClients, setReengagementClients] = useState<ReengagementClient[]>([]);
  const [loadingReengage, setLoadingReengage] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "" });
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", phone: "", email: "", surname: "", house_no: "", society: "", notes: "" });
  const [savingEdit, setSavingEdit] = useState(false);
  const [accountFilter, setAccountFilter] = useState<"all" | "registered" | "guest">("all");
  const { toast } = useToast();

  const loadCustomers = async () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (sort) params.set("sort", sort);
    const res = await fetch(`/api/customers?${params}`);
    const data = await res.json();
    setCustomers(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    loadCustomers();
  }, [search, sort]);

  const loadReengagement = async () => {
    setLoadingReengage(true);
    const res = await fetch("/api/customers/reengagement");
    const data = await res.json();
    setReengagementClients(Array.isArray(data) ? data : []);
    setLoadingReengage(false);
  };

  useEffect(() => {
    if (tab === "reengagement") loadReengagement();
  }, [tab]);

  const addCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      toast("Customer added");
      setForm({ name: "", phone: "", email: "" });
      setShowAdd(false);
      loadCustomers();
    } else {
      const errData = await res.json().catch(() => ({}));
      toast(errData.error || "Failed to add customer", "error");
    }
  };

  const viewCustomer = async (id: number, openEdit = false) => {
    setLoadingDetail(true);
    setEditingCustomer(false);
    const res = await fetch(`/api/customers/${id}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedCustomer(data);
      if (openEdit) {
        const c = data.customer;
        setEditForm({ name: c.name, phone: c.phone, email: c.email || "", surname: c.surname || "", house_no: c.house_no || "", society: c.society || "", notes: c.notes || "" });
        setEditingCustomer(true);
      }
    } else {
      toast("Failed to load customer details", "error");
    }
    setLoadingDetail(false);
  };

  const saveEditCustomer = async () => {
    if (!selectedCustomer) return;
    setSavingEdit(true);
    const res = await fetch(`/api/customers/${selectedCustomer.customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      toast("Customer updated");
      setEditingCustomer(false);
      setSelectedCustomer((prev) =>
        prev ? { ...prev, customer: { ...prev.customer, ...editForm } } : null
      );
      loadCustomers();
    } else {
      const errData = await res.json().catch(() => ({}));
      toast(errData.error || "Failed to update", "error");
    }
    setSavingEdit(false);
  };

  const buildWaUrl = (phone: string, message: string) => {
    const digits = phone.replace(/\D/g, "");
    const wa = digits.startsWith("0") ? "92" + digits.slice(1) : digits.startsWith("92") ? digits : "92" + digits;
    return `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
  };

  return (
    <div className="space-y-6">
      {/* Tab switcher */}
      <div className="flex gap-2">
        <button onClick={() => setTab("all")}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${tab === "all" ? "bg-gold text-white" : "bg-white border border-gray-200 text-gray-600 hover:border-gold hover:text-gold"}`}>
          All Clients
        </button>
        <button onClick={() => setTab("reengagement")}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${tab === "reengagement" ? "bg-orange-500 text-white" : "bg-white border border-gray-200 text-gray-600 hover:border-orange-400 hover:text-orange-500"}`}>
          Re-engage
          {reengagementClients.length > 0 && tab !== "reengagement" && (
            <span className="bg-orange-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{reengagementClients.length}</span>
          )}
        </button>
      </div>

      {/* ── Re-engage tab ── */}
      {tab === "reengagement" && (
        <div className="space-y-4">
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <p className="text-sm text-orange-800 font-medium">Smart Re-engagement</p>
            <p className="text-xs text-orange-600 mt-0.5">
              Regular clients flagged when they exceed their own visit rhythm (30% grace). Irregular clients flagged after 45 days. Sorted by most overdue first.
            </p>
          </div>

          {loadingReengage ? (
            <div className="bg-white rounded-lg border border-gray-100 p-12 text-center text-gray-400 text-sm">Loading…</div>
          ) : reengagementClients.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-100 p-12 text-center">
              <p className="text-gray-400 text-sm">All clients are up to date 🎉</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reengagementClients.map((c) => (
                <div key={c.id} className="bg-white rounded-lg border border-gray-100 p-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-charcoal">{c.name}</p>
                        {c.hasPattern ? (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                            Every ~{c.avgGapDays}d
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                            {c.visitCount} visit{c.visitCount !== 1 ? "s" : ""}
                          </span>
                        )}
                        {c.daysOverdue > 0 && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-500">
                            {c.daysOverdue}d overdue
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{c.phone}</p>
                      <div className="flex gap-3 mt-1 text-xs text-gray-400 flex-wrap">
                        <span>Last: {new Date(c.lastVisit + "T00:00:00").toLocaleDateString("en-PK", { day: "numeric", month: "short" })}</span>
                        <span className="text-orange-500 font-medium">{c.daysSince}d ago</span>
                        {c.commonService && <span>Usually: {c.commonService}</span>}
                      </div>
                    </div>
                    <a
                      href={buildWaUrl(c.phone, c.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-shrink-0 flex items-center gap-1.5 bg-[#25D366] text-white text-xs font-medium px-3 py-2 rounded-lg hover:bg-[#1EBE5A] transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                      Send
                    </a>
                  </div>
                  {/* Preview the message */}
                  <details className="text-xs text-gray-400 cursor-pointer">
                    <summary className="hover:text-gray-600 select-none">Preview message</summary>
                    <p className="mt-2 bg-gray-50 rounded p-3 text-gray-600 whitespace-pre-wrap leading-relaxed">{c.message}</p>
                  </details>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "all" && (<>
      {/* Customer detail modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSelectedCustomer(null)} />
          <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full mx-3 sm:mx-4 max-h-[90vh] sm:max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 sm:p-6 border-b border-gray-100">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {editingCustomer ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">First Name</label>
                          <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">Surname</label>
                          <input value={editForm.surname} onChange={(e) => setEditForm({ ...editForm, surname: e.target.value })}
                            placeholder="Optional" className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">Phone</label>
                          <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                            className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">Email</label>
                          <input value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            placeholder="Optional" className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">House No.</label>
                          <input value={editForm.house_no} onChange={(e) => setEditForm({ ...editForm, house_no: e.target.value })}
                            placeholder="e.g. 12-B" className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">Society / Area</label>
                          <input value={editForm.society} onChange={(e) => setEditForm({ ...editForm, society: e.target.value })}
                            placeholder="e.g. Nasheman-e-Iqbal" className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-gray-400 uppercase mb-1">Notes</label>
                        <textarea value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                          placeholder="Allergies, preferences, etc." rows={2}
                          className="w-full px-3 py-2 rounded border border-gray-200 text-sm focus:border-gold outline-none resize-none" />
                      </div>
                      <div className="flex gap-2">
                        <button onClick={saveEditCustomer} disabled={savingEdit} className="btn-gold text-sm py-1.5 px-4 disabled:opacity-50">
                          {savingEdit ? "Saving…" : "Save"}
                        </button>
                        <button onClick={() => setEditingCustomer(false)} className="text-sm text-gray-500 hover:text-gray-700 px-3">
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-heading text-lg sm:text-xl font-semibold text-charcoal truncate">
                        {selectedCustomer.customer.name}{selectedCustomer.customer.surname ? ` ${selectedCustomer.customer.surname}` : ""}
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-500 mt-1">
                        {selectedCustomer.customer.phone}
                        {selectedCustomer.customer.email && ` • ${selectedCustomer.customer.email}`}
                      </p>
                      {(selectedCustomer.customer.house_no || selectedCustomer.customer.society) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {[selectedCustomer.customer.house_no, selectedCustomer.customer.society].filter(Boolean).join(", ")}
                        </p>
                      )}
                      {selectedCustomer.customer.notes && (
                        <p className="text-xs text-gray-400 mt-0.5 italic">{selectedCustomer.customer.notes}</p>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {!editingCustomer && (
                    <button
                      onClick={() => {
                        const c = selectedCustomer.customer;
                        setEditForm({ name: c.name, phone: c.phone, email: c.email || "", surname: c.surname || "", house_no: c.house_no || "", society: c.society || "", notes: c.notes || "" });
                        setEditingCustomer(true);
                      }}
                      className="text-xs text-gold hover:text-gold-dark font-medium border border-gold/30 rounded px-2.5 py-1.5"
                    >
                      Edit
                    </button>
                  )}
                  <button onClick={() => setSelectedCustomer(null)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">
                    &times;
                  </button>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 mt-4">
                <div className="bg-green-50 rounded-md p-2 sm:p-3 text-center">
                  <p className="text-[10px] sm:text-xs text-gray-500">Total Spent</p>
                  <p className="text-sm sm:text-lg font-bold text-green-600">Rs. {selectedCustomer.stats.totalSpent.toFixed(0)}</p>
                </div>
                <div className="bg-blue-50 rounded-md p-2 sm:p-3 text-center">
                  <p className="text-[10px] sm:text-xs text-gray-500">Visits</p>
                  <p className="text-sm sm:text-lg font-bold text-blue-600">{selectedCustomer.stats.totalVisits}</p>
                </div>
                <div className="bg-red-50 rounded-md p-2 sm:p-3 text-center">
                  <p className="text-[10px] sm:text-xs text-gray-500">Discounts</p>
                  <p className="text-sm sm:text-lg font-bold text-red-500">Rs. {selectedCustomer.stats.totalDiscount.toFixed(0)}</p>
                </div>
              </div>
              {selectedCustomer.stats.lastVisit && (
                <p className="text-xs text-gray-400 mt-3">
                  Last visit: {new Date(selectedCustomer.stats.lastVisit).toLocaleDateString()}
                </p>
              )}

              {/* Outstanding balance banner */}
              {(() => {
                const outstandingBills = selectedCustomer.bills.filter(b => b.payment_status === "pending" || b.payment_status === "partial");
                if (outstandingBills.length === 0) return null;
                const outstandingTotal = outstandingBills.reduce((sum, b) => {
                  if (b.payment_status === "partial") return sum + b.total - (b.amount_paid ?? 0);
                  return sum + b.total;
                }, 0);
                return (
                  <div className="mt-3 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 flex items-center gap-2">
                    <svg className="w-4 h-4 text-orange-500 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                    <p className="text-xs text-orange-700 font-medium">
                      Outstanding balance: <span className="font-bold">Rs. {outstandingTotal.toLocaleString()}</span>
                      {outstandingBills.length > 1 && ` across ${outstandingBills.length} bills`}
                    </p>
                  </div>
                );
              })()}
            </div>

            {/* Transaction history */}
            <div className="overflow-y-auto flex-1 p-4 sm:p-6 space-y-6">
              {/* Walk-in bills */}
              {selectedCustomer.bills.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                    Walk-in Bills
                  </h4>
                  <div className="space-y-3">
                    {selectedCustomer.bills.map((bill) => {
                      const isOutstanding = bill.payment_status === "pending" || bill.payment_status === "partial";
                      const remaining = bill.payment_status === "partial" ? bill.total - (bill.amount_paid ?? 0) : bill.total;
                      return (
                        <div key={bill.id} className={`flex items-start justify-between gap-3 py-3 border-b border-gray-50 ${isOutstanding ? "bg-orange-50/50 -mx-1 px-1 rounded" : ""}`}>
                          <div className="min-w-0 flex-1">
                            <div className="space-y-0.5">
                              {bill.service_name.split("|||").map((part, i) => (
                                <p key={i} className="text-sm font-medium text-charcoal">{part.split("~~")[0]?.trim() || part.trim()}</p>
                              ))}
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {new Date(bill.created_at).toLocaleDateString()} • {bill.payment_method}
                            </p>
                            {isOutstanding && (
                              <span className={`inline-block mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${bill.payment_status === "partial" ? "bg-yellow-100 text-yellow-700" : "bg-orange-100 text-orange-700"}`}>
                                {bill.payment_status === "partial" ? `Partial — Rs. ${remaining.toFixed(0)} due` : "Unpaid"}
                              </span>
                            )}
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className={`text-sm font-bold ${isOutstanding ? "text-orange-600" : "text-green-600"}`}>Rs. {bill.total.toFixed(0)}</p>
                            {bill.discount > 0 && (
                              <p className="text-xs text-red-400">-Rs. {bill.discount.toFixed(0)} off</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Appointment bookings */}
              {selectedCustomer.bookingHistory.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                    Appointments
                  </h4>
                  <div className="space-y-3">
                    {selectedCustomer.bookingHistory.map((bk) => {
                      const finalTotal = bk.total - bk.discount;
                      const statusColors: Record<string, string> = {
                        confirmed: "text-blue-600 bg-blue-50",
                        completed: "text-green-700 bg-green-50",
                        cancelled: "text-red-600 bg-red-50",
                        pending: "text-yellow-700 bg-yellow-50",
                      };
                      return (
                        <div key={bk.group_id} className="flex items-start justify-between gap-3 py-3 border-b border-gray-50">
                          <div className="min-w-0 flex-1">
                            <div className="space-y-0.5">
                              {bk.service_names.split(" + ").map((s, i) => (
                                <p key={i} className="text-sm font-medium text-charcoal">{s.trim()}</p>
                              ))}
                            </div>
                            <p className="text-xs text-gray-400 mt-0.5">{bk.date} · {bk.time}</p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm font-bold text-charcoal">Rs. {finalTotal.toFixed(0)}</p>
                            {bk.discount > 0 && (
                              <p className="text-xs text-red-400">-Rs. {bk.discount.toFixed(0)} off</p>
                            )}
                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full capitalize ${statusColors[bk.status] || "text-gray-600 bg-gray-100"}`}>
                              {bk.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedCustomer.bills.length === 0 && selectedCustomer.bookingHistory.length === 0 && (
                <p className="text-sm text-gray-400 py-4 text-center">No history yet</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Search & Add */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 space-y-3">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-4 py-2 rounded-md border border-gray-200 text-sm focus:border-gold outline-none"
            />
          </div>
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="btn-gold text-sm py-2"
          >
            + Add Customer
          </button>
        </div>
        {/* Sort filters */}
        <div className="flex flex-wrap gap-2">
          {[
            { value: "newest", label: "Newest" },
            { value: "highest_spend", label: "Highest Spend" },
            { value: "lowest_spend", label: "Lowest Spend" },
            { value: "most_visits", label: "Most Visits" },
            { value: "least_visits", label: "Least Visits" },
            { value: "recent_visit", label: "Recent Visit" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => setSort(opt.value)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                sort === opt.value
                  ? "bg-gold text-white border-gold"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gold hover:text-gold"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add form */}
      {showAdd && (
        <form onSubmit={addCustomer} className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
          <h3 className="font-heading text-lg font-semibold mb-4">New Customer</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="Name *"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-4 py-2 rounded-md border border-gray-200 text-sm focus:border-gold outline-none"
            />
            <input
              type="tel"
              placeholder="Phone *"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="px-4 py-2 rounded-md border border-gray-200 text-sm focus:border-gold outline-none"
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="px-4 py-2 rounded-md border border-gray-200 text-sm focus:border-gold outline-none"
            />
          </div>
          <div className="flex gap-2 mt-4">
            <button type="submit" className="btn-gold text-sm py-2">Save</button>
            <button type="button" onClick={() => setShowAdd(false)} className="text-sm text-gray-500 hover:text-gray-700 px-4">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Account registration stat */}
      {(() => {
        const registered = customers.filter((c) => c.has_account === 1).length;
        return (
          <div className="bg-white rounded-lg border border-gray-100 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wide">Total Clients</p>
                <p className="text-2xl font-heading font-bold text-charcoal">{customers.length}</p>
              </div>
              <div className="h-8 w-px bg-gray-100" />
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wide">Online Accounts</p>
                <p className="text-2xl font-heading font-bold text-gold">{registered}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wide">Guest Only</p>
                <p className="text-2xl font-heading font-bold text-gray-400">{customers.length - registered}</p>
              </div>
            </div>
            <div className="flex gap-2">
              {(["all", "registered", "guest"] as const).map((f) => (
                <button key={f} onClick={() => setAccountFilter(f)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${accountFilter === f ? "bg-gold text-white border-gold" : "bg-white text-gray-500 border-gray-200 hover:border-gold/50"}`}>
                  {f === "all" ? "All" : f === "registered" ? "Has Account" : "Guest Only"}
                </button>
              ))}
            </div>
          </div>
        );
      })()}
      {/* Filtered count */}
      {accountFilter !== "all" && (
        <div className="text-xs text-gray-400 px-1">
          Showing {customers.filter((c) => accountFilter === "registered" ? c.has_account === 1 : c.has_account !== 1).length} of {customers.length}
        </div>
      )}

      {/* Customers — table (desktop) */}
      <div className="hidden md:block bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider bg-gray-50">
                <th className="px-6 py-3">#</th>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Phone</th>
                <th className="px-6 py-3">Account</th>
                <th className="px-6 py-3">Total Spent</th>
                <th className="px-6 py-3">Visits</th>
                <th className="px-6 py-3">Last Visit</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(() => {
                const visible = customers.filter((c) =>
                  accountFilter === "all" ? true :
                  accountFilter === "registered" ? c.has_account === 1 : c.has_account !== 1
                );
                if (visible.length === 0) return (
                  <tr><td colSpan={8} className="px-6 py-12 text-center text-gray-400">No customers found</td></tr>
                );
                return visible.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-400">{c.id}</td>
                    <td className="px-6 py-4 text-sm font-medium text-charcoal">{c.name}{c.surname ? ` ${c.surname}` : ""}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{c.phone}</td>
                    <td className="px-6 py-4">
                      {c.has_account === 1
                        ? <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gold/10 text-gold">Registered</span>
                        : <span className="text-xs text-gray-400">Guest</span>
                      }
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-green-600">
                      {c.total_spent ? `Rs. ${Number(c.total_spent).toLocaleString()}` : "—"}
                    </td>
                    <td className="px-6 py-4 text-sm text-blue-600 font-medium">
                      {c.visit_count ?? 0}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {c.last_visit ? new Date(c.last_visit).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <button onClick={() => viewCustomer(c.id)} disabled={loadingDetail}
                          className="text-xs text-gold hover:text-gold-dark font-medium">View</button>
                        <button onClick={() => viewCustomer(c.id, true)} disabled={loadingDetail}
                          className="text-xs text-gray-400 hover:text-gray-600 font-medium">Edit</button>
                      </div>
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customers — cards (mobile) */}
      <div className="md:hidden space-y-3">
        {(() => {
          const visible = customers.filter((c) =>
            accountFilter === "all" ? true :
            accountFilter === "registered" ? c.has_account === 1 : c.has_account !== 1
          );
          if (visible.length === 0) return (
            <div className="bg-white rounded-lg shadow-sm border border-gray-100 px-4 py-12 text-center text-gray-400 text-sm">
              No customers found
            </div>
          );
          return visible.map((c) => (
            <div key={c.id} className="bg-white rounded-lg shadow-sm border border-gray-100 p-4">
              <div className="flex items-start justify-between gap-3">
                <button onClick={() => viewCustomer(c.id)} disabled={loadingDetail} className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium text-charcoal truncate">{c.name}{c.surname ? ` ${c.surname}` : ""}</p>
                    {c.has_account === 1 && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-gold/10 text-gold">Registered</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{c.phone}</p>
                  <div className="flex gap-3 mt-1.5">
                    {(c.total_spent ?? 0) > 0 && (
                      <span className="text-xs font-semibold text-green-600">Rs. {Number(c.total_spent).toLocaleString()}</span>
                    )}
                    {(c.visit_count ?? 0) > 0 && (
                      <span className="text-xs text-blue-500">{c.visit_count} visit{Number(c.visit_count) !== 1 ? "s" : ""}</span>
                    )}
                    {c.last_visit && (
                      <span className="text-xs text-gray-400">{new Date(c.last_visit).toLocaleDateString()}</span>
                    )}
                  </div>
                </button>
                <div className="flex flex-col items-end gap-2 flex-shrink-0">
                  <button onClick={() => viewCustomer(c.id)} disabled={loadingDetail}
                    className="text-xs text-gold font-medium">View →</button>
                  <button onClick={() => viewCustomer(c.id, true)} disabled={loadingDetail}
                    className="text-xs text-gray-400 hover:text-gray-600 font-medium">Edit</button>
                </div>
              </div>
            </div>
          ));
        })()}
      </div>
      </>)}
    </div>
  );
}
