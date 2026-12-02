"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

interface Booking {
  group_id: number;
  date: string;
  time: string;
  notes: string;
  status: string;
  service_names: string;
  service_list: string[];
  total: number;
  discount: number;
  final_total: number;
}

interface Customer {
  customerId: number;
  phone: string;
  name: string;
}

type Filter = "month" | "3months" | "all";

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

function formatShortDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-50 text-yellow-700",
  confirmed: "bg-blue-50 text-blue-700",
  completed: "bg-green-50 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
  no_show: "bg-red-50 text-red-600",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No Show",
};

function filterCutoff(filter: Filter): string {
  const now = new Date();
  if (filter === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
  }
  if (filter === "3months") {
    const d = new Date(now);
    d.setMonth(d.getMonth() - 3);
    return d.toISOString().split("T")[0];
  }
  return "0000-00-00";
}

export default function AccountPage() {
  const router = useRouter();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    fetch("/api/auth/customer")
      .then((r) => r.json())
      .then((data) => {
        if (!data.customer) {
          router.replace("/account/login");
        } else {
          setCustomer(data.customer);
          return fetch("/api/account/bookings").then((r) => r.json());
        }
      })
      .then((data) => {
        if (Array.isArray(data)) setBookings(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/customer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/");
    router.refresh();
  };

  const today = new Date().toISOString().split("T")[0];
  const cutoff = filterCutoff(filter);

  const filteredBookings = useMemo(
    () => bookings.filter((b) => b.date >= cutoff),
    [bookings, cutoff]
  );

  // Stats
  const stats = useMemo(() => {
    // Savings: discounts in filtered period (any status)
    const totalSaved = filteredBookings.reduce((sum, b) => sum + b.discount, 0);

    // Visits: completed bookings in filtered period
    const visits = filteredBookings.filter((b) => b.status === "completed").length;

    // Outstanding: ALL past bookings still pending/confirmed (no filter — always full picture)
    const outstanding = bookings
      .filter((b) => b.date < today && (b.status === "pending" || b.status === "confirmed"))
      .reduce((sum, b) => sum + b.final_total, 0);

    // Favourite service: most common across filtered bookings
    const serviceCount: Record<string, number> = {};
    filteredBookings.forEach((b) => {
      b.service_list.forEach((s) => {
        const name = s.trim();
        if (name) serviceCount[name] = (serviceCount[name] ?? 0) + 1;
      });
    });
    const favService = Object.entries(serviceCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    return { totalSaved, visits, outstanding, favService };
  }, [filteredBookings, bookings, today]);

  const upcoming = filteredBookings.filter(
    (b) => b.date >= today && b.status !== "cancelled"
  );
  const past = filteredBookings.filter(
    (b) => b.date < today || b.status === "cancelled" || b.status === "completed"
  );

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="min-h-screen pt-28 bg-cream flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
        </div>
        <Footer />
      </>
    );
  }

  if (!customer) return null;

  return (
    <>
      <Navbar />
      <section className="pt-28 pb-16 px-4 bg-cream min-h-screen">
        <div className="max-w-2xl mx-auto space-y-5">

          {/* Profile header */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-gold/10 text-gold flex items-center justify-center font-heading font-bold text-xl">
                {customer.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-heading font-semibold text-charcoal text-lg">{customer.name}</p>
                <p className="text-sm text-gray-400">{customer.phone}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/book" className="btn-gold text-sm py-2 px-4">Book Again</Link>
              <button onClick={handleLogout} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
                Sign out
              </button>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-2">
            {(["month", "3months", "all"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  filter === f
                    ? "bg-gold text-white shadow-sm"
                    : "bg-white text-gray-500 border border-gray-200 hover:border-gold/40 hover:text-charcoal"
                }`}
              >
                {f === "month" ? "This Month" : f === "3months" ? "Last 3 Months" : "All Time"}
              </button>
            ))}
          </div>

          {/* Stats cards */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
              label="Total Saved"
              value={`Rs. ${stats.totalSaved.toLocaleString()}`}
              sub={filter === "all" ? "All time" : filter === "month" ? "This month" : "Last 3 months"}
              accent="gold"
            />
            <StatCard
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              }
              label="You Owe"
              value={stats.outstanding > 0 ? `Rs. ${stats.outstanding.toLocaleString()}` : "All clear ✓"}
              sub={stats.outstanding > 0 ? "Past unpaid visits" : "Nothing outstanding"}
              accent={stats.outstanding > 0 ? "red" : "green"}
            />
            <StatCard
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
              label="Completed Visits"
              value={String(stats.visits)}
              sub={filter === "all" ? "All time" : filter === "month" ? "This month" : "Last 3 months"}
              accent="blue"
            />
            <StatCard
              icon={
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              }
              label="Favourite Service"
              value={stats.favService ?? "—"}
              sub={stats.favService ? "Most booked" : "No bookings yet"}
              accent="purple"
              smallValue={!!stats.favService && stats.favService.length > 14}
            />
          </div>

          {/* Outstanding detail */}
          {stats.outstanding > 0 && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-red-700">Outstanding Balance</p>
                  <div className="mt-2 space-y-1">
                    {bookings
                      .filter((b) => b.date < today && (b.status === "pending" || b.status === "confirmed"))
                      .map((b) => (
                        <div key={b.group_id} className="flex justify-between text-xs text-red-600">
                          <span>{formatShortDate(b.date)} · {b.service_names}</span>
                          <span className="font-semibold ml-4">Rs. {b.final_total.toLocaleString()}</span>
                        </div>
                      ))}
                  </div>
                  <p className="text-xs text-red-500 mt-2">Please contact us to settle your balance.</p>
                </div>
              </div>
            </div>
          )}

          {/* Upcoming */}
          <div>
            <h2 className="font-heading font-semibold text-charcoal text-lg mb-3">
              Upcoming Appointments
              {upcoming.length > 0 && (
                <span className="ml-2 text-sm font-normal text-gold">{upcoming.length}</span>
              )}
            </h2>
            {upcoming.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
                <p className="text-gray-400 text-sm mb-4">No upcoming appointments</p>
                <Link href="/book" className="btn-gold text-sm">Book an Appointment</Link>
              </div>
            ) : (
              <div className="space-y-3">
                {upcoming.map((b) => <BookingCard key={b.group_id} booking={b} />)}
              </div>
            )}
          </div>

          {/* Past */}
          {past.length > 0 && (
            <div>
              <h2 className="font-heading font-semibold text-charcoal text-lg mb-3">Past Appointments</h2>
              <div className="space-y-3">
                {past.map((b) => <BookingCard key={b.group_id} booking={b} past />)}
              </div>
            </div>
          )}

        </div>
      </section>
      <Footer />
    </>
  );
}

function StatCard({
  icon, label, value, sub, accent, smallValue,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  accent: "gold" | "red" | "green" | "blue" | "purple";
  smallValue?: boolean;
}) {
  const accentMap = {
    gold:   { bg: "bg-gold/8",   icon: "text-gold",        value: "text-charcoal" },
    red:    { bg: "bg-red-50",   icon: "text-red-500",     value: "text-red-700"  },
    green:  { bg: "bg-green-50", icon: "text-green-600",   value: "text-green-700"},
    blue:   { bg: "bg-blue-50",  icon: "text-blue-500",    value: "text-blue-700" },
    purple: { bg: "bg-purple-50",icon: "text-purple-500",  value: "text-purple-700"},
  };
  const c = accentMap[accent];
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <div className={`w-8 h-8 rounded-lg ${c.bg} ${c.icon} flex items-center justify-center mb-3`}>
        {icon}
      </div>
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className={`font-heading font-bold ${c.value} ${smallValue ? "text-sm leading-tight" : "text-xl"} truncate`}>
        {value}
      </p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  );
}

function BookingCard({ booking, past }: { booking: Booking; past?: boolean }) {
  const statusStyle = STATUS_STYLES[booking.status] ?? "bg-gray-100 text-gray-500";
  const statusLabel = STATUS_LABELS[booking.status] ?? booking.status;

  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-5 ${past ? "border-gray-100 opacity-75" : "border-gold/20"}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-semibold text-charcoal">{formatDate(booking.date)}</p>
          <p className="text-sm text-gray-500 mt-0.5">{booking.time}</p>
        </div>
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${statusStyle}`}>
          {statusLabel}
        </span>
      </div>
      <p className="text-sm text-gray-600 mb-2">{booking.service_names}</p>
      {booking.notes && (
        <p className="text-xs text-gray-400 italic mb-2">&ldquo;{booking.notes}&rdquo;</p>
      )}
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gold">Rs. {booking.final_total.toLocaleString()}</p>
        {booking.discount > 0 && (
          <p className="text-xs text-green-600 font-medium">
            Rs. {booking.discount.toLocaleString()} saved
          </p>
        )}
      </div>
    </div>
  );
}
