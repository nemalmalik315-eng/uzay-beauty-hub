"use client";

import { useState, useEffect } from "react";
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
  total: number;
}

interface Customer {
  customerId: number;
  phone: string;
  name: string;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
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

export default function AccountPage() {
  const router = useRouter();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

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
  const upcoming = bookings.filter((b) => b.date >= today && b.status !== "cancelled");
  const past = bookings.filter((b) => b.date < today || b.status === "cancelled" || b.status === "completed");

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
        <div className="max-w-2xl mx-auto space-y-6">

          {/* Profile header */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex items-center justify-between gap-4">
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
              <Link href="/book" className="btn-gold text-sm py-2 px-4">
                Book Again
              </Link>
              <button
                onClick={handleLogout}
                className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>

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
                {upcoming.map((b) => (
                  <BookingCard key={b.group_id} booking={b} />
                ))}
              </div>
            )}
          </div>

          {/* Past */}
          {past.length > 0 && (
            <div>
              <h2 className="font-heading font-semibold text-charcoal text-lg mb-3">Past Appointments</h2>
              <div className="space-y-3">
                {past.map((b) => (
                  <BookingCard key={b.group_id} booking={b} past />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <Footer />
    </>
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
        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusStyle}`}>
          {statusLabel}
        </span>
      </div>
      <p className="text-sm text-gray-600 mb-2">{booking.service_names}</p>
      {booking.notes && (
        <p className="text-xs text-gray-400 italic mb-2">&ldquo;{booking.notes}&rdquo;</p>
      )}
      <p className="text-sm font-semibold text-gold">Rs. {Number(booking.total).toLocaleString()}</p>
    </div>
  );
}
