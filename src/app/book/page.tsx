"use client";

import { useState, useEffect, useRef } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

interface Service {
  id: number;
  name: string;
  category: string;
  price: number;
  price_max?: number | null;
  duration: number;
  duration_max?: number | null;
  description?: string | null;
}

interface Deal {
  id: number;
  collection: string;
  color: string;
  name: string;
  service_ids: number[];
  services: { name: string; price: number }[];
  original_price: number;
  discount_percent: number | null;
  custom_price: number | null;
  final_price: number;
  active: boolean;
}

interface Slot {
  id: number;
  selectedServices: Record<number, number>;
  date: string;
  time: string;
  activeCategory: string;
  searchQuery: string;
}

function newSlot(id: number): Slot {
  return { id, selectedServices: {}, date: "", time: "", activeCategory: "All", searchQuery: "" };
}

function getTimeSlots(dateStr: string): string[] {
  const allSlots = [
    "11:30 AM",
    "12:00 PM", "12:30 PM", "1:00 PM", "1:30 PM",
    "2:00 PM", "2:30 PM", "3:00 PM", "3:30 PM",
    "4:00 PM", "4:30 PM", "5:00 PM", "5:30 PM",
    "6:00 PM", "6:30 PM", "7:00 PM", "7:30 PM",
  ];
  if (!dateStr) return allSlots.slice(0, -1);
  const day = new Date(dateStr + "T00:00:00").getDay();
  return [2, 3, 4, 6].includes(day) ? allSlots : allSlots.slice(0, -1);
}

const CATEGORY_ORDER = [
  "Hair Cut", "Hair Treatment", "Hair Colour", "Facials", "Cleansing", "Polisher",
  "Body Waxing", "Face Waxing", "Threading", "Manicure & Pedicure", "Makeup", "Kids",
  "Massage", "Mehndi", "Assistant Bridal", "Signature Bridal", "Bridal",
];

export default function BookPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [slots, setSlots] = useState<Slot[]>([newSlot(1)]);
  const [contact, setContact] = useState({ name: "", phone: "", notes: "" });
  const [submitted, setSubmitted] = useState(false);
  const [submittedCount, setSubmittedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loggedInName, setLoggedInName] = useState<string | null>(null);
  const nextId = useRef(2);

  useEffect(() => {
    fetch("/api/services")
      .then((r) => r.json())
      .then((data) => setServices(Array.isArray(data) ? data : []));
    fetch("/api/deals")
      .then((r) => r.json())
      .then((data) => setDeals(Array.isArray(data) ? data : []));
    fetch("/api/auth/customer")
      .then((r) => r.json())
      .then((data) => {
        if (data.customer) {
          setLoggedInName(data.customer.name);
          setContact((c) => ({ ...c, name: data.customer.name, phone: data.customer.phone }));
        }
      })
      .catch(() => {});
  }, []);

  const updateSlot = (id: number, patch: Partial<Slot>) =>
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const addSlot = () => {
    const id = nextId.current++;
    setSlots((prev) => [...prev, newSlot(id)]);
  };

  const removeSlot = (id: number) =>
    setSlots((prev) => prev.filter((s) => s.id !== id));

  const addService = (slotId: number, serviceId: number) =>
    updateSlot(slotId, {
      selectedServices: {
        ...slots.find((s) => s.id === slotId)!.selectedServices,
        [serviceId]: (slots.find((s) => s.id === slotId)!.selectedServices[serviceId] || 0) + 1,
      },
    });

  const removeOne = (slotId: number, serviceId: number) => {
    const slot = slots.find((s) => s.id === slotId)!;
    const qty = slot.selectedServices[serviceId] || 0;
    if (qty <= 1) {
      const next = { ...slot.selectedServices };
      delete next[serviceId];
      updateSlot(slotId, { selectedServices: next });
    } else {
      updateSlot(slotId, { selectedServices: { ...slot.selectedServices, [serviceId]: qty - 1 } });
    }
  };

  const today = new Date().toISOString().split("T")[0];

  const dealCollections = Array.from(new Set(deals.map((d) => d.collection)));
  const getDealCollectionColor = (name: string) => deals.find((d) => d.collection === name)?.color ?? "#C9A84C";

  const allCats = Array.from(new Set(services.map((s) => s.category)))
    .filter((c) => c !== "October Deals")
    .sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a);
      const bi = CATEGORY_ORDER.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  const categories = ["All", ...allCats];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const slot of slots) {
      if (Object.keys(slot.selectedServices).length === 0) {
        alert("Please select at least one service for each appointment.");
        return;
      }
      if (!slot.date || !slot.time) {
        alert("Please pick a date and time for each appointment.");
        return;
      }
    }
    setLoading(true);
    try {
      const results = await Promise.all(
        slots.map((slot) => {
          const serviceIds = Object.entries(slot.selectedServices).flatMap(([id, qty]) =>
            Array(qty).fill(Number(id))
          );
          return fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: contact.name,
              phone: contact.phone,
              notes: contact.notes,
              date: slot.date,
              time: slot.time,
              service_ids: serviceIds,
            }),
          });
        })
      );
      if (results.every((r) => r.ok)) {
        setSubmittedCount(slots.length);
        setSubmitted(true);
        setContact({ name: "", phone: "", notes: "" });
        setSlots([newSlot(1)]);
        nextId.current = 2;
      } else {
        alert("Some bookings failed. Please try again or contact us via WhatsApp.");
      }
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const totalServices = slots.reduce(
    (n, s) => n + Object.values(s.selectedServices).reduce((a, b) => a + b, 0),
    0
  );
  const grandTotal = slots.reduce((sum, slot) => {
    return sum + Object.entries(slot.selectedServices).reduce((s, [id, qty]) => {
      const svc = services.find((sv) => sv.id === Number(id));
      return s + (svc ? svc.price * qty : 0);
    }, 0);
  }, 0);

  return (
    <>
      <Navbar />

      <section className="pt-28 pb-16 px-4 bg-charcoal-dark">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-gold font-medium tracking-wider uppercase text-sm mb-3">
            Reserve Your Spot
          </p>
          <h1 className="text-4xl md:text-5xl font-heading font-bold text-white mb-4">
            Book an Appointment
          </h1>
          <p className="text-gray-300 text-lg">
            Choose your services, pick a date, and you&apos;re all set
          </p>
        </div>
      </section>

      <section className="py-16 px-4 bg-cream">
        <div className="max-w-4xl mx-auto">
          {submitted ? (
            <div className="card text-center py-12">
              <div className="flex justify-center mb-4">
                <svg className="w-16 h-16 text-gold" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-2xl font-heading font-bold text-charcoal mb-2">
                {submittedCount > 1 ? `${submittedCount} Appointments Received!` : "Request Received!"}
              </h2>
              <p className="text-gray-500 mb-6">
                We&apos;ll WhatsApp you shortly to confirm your appointment{submittedCount > 1 ? "s" : ""}.
              </p>
              <button onClick={() => setSubmitted(false)} className="btn-gold">
                Book Another
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-8">

              {/* Account prompt */}
              {!loggedInName && (
                <div className="bg-white rounded-xl border border-gold/20 p-4 flex items-center justify-between gap-4 flex-wrap">
                  <p className="text-sm text-gray-500">
                    Have an account? Sign in to auto-fill your details and track bookings.
                  </p>
                  <div className="flex gap-3 flex-shrink-0">
                    <a href="/account/login" className="text-sm font-medium text-gold hover:underline">Sign in</a>
                    <span className="text-gray-300">|</span>
                    <a href="/account/register" className="text-sm font-medium text-charcoal hover:text-gold">Register</a>
                  </div>
                </div>
              )}
              {loggedInName && (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
                  <svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                  </svg>
                  <p className="text-sm text-green-700">
                    Signed in as <span className="font-medium">{loggedInName}</span> — details pre-filled.
                    <a href="/account" className="ml-2 underline">View bookings</a>
                  </p>
                </div>
              )}

              {/* Step 1: Your Details */}
              <div className="card">
                <div className="flex items-center gap-3 mb-6">
                  <span className="w-8 h-8 bg-gold text-white rounded-full flex items-center justify-center text-sm font-bold">1</span>
                  <h2 className="text-xl font-heading font-bold text-charcoal">Your Details</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-charcoal mb-2">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={contact.name}
                      onChange={(e) => setContact({ ...contact, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition-all bg-white"
                      placeholder="Enter your name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-charcoal mb-2">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={contact.phone}
                      onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition-all bg-white"
                      placeholder="+92 300 1234567"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Appointments */}
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-8 h-8 bg-gold text-white rounded-full flex items-center justify-center text-sm font-bold">2</span>
                  <h2 className="text-xl font-heading font-bold text-charcoal">Your Appointments</h2>
                </div>

                <div className="space-y-6">
                  {slots.map((slot, index) => {
                    const isSearching = slot.searchQuery.trim().length > 0;
                    const isDealCollection = dealCollections.includes(slot.activeCategory);

                    const filteredServices = isSearching
                      ? services.filter((s) =>
                          s.name.toLowerCase().includes(slot.searchQuery.toLowerCase()) ||
                          s.category.toLowerCase().includes(slot.searchQuery.toLowerCase()) ||
                          (s.description ?? "").toLowerCase().includes(slot.searchQuery.toLowerCase())
                        )
                      : slot.activeCategory === "All"
                      ? services
                      : services.filter((s) => s.category === slot.activeCategory);

                    const selectedDetails = Object.entries(slot.selectedServices)
                      .map(([id, qty]) => {
                        const svc = services.find((s) => s.id === Number(id));
                        return svc ? { ...svc, qty } : null;
                      })
                      .filter(Boolean) as (Service & { qty: number })[];

                    const slotTotal = selectedDetails.reduce((s, sv) => s + sv.price * sv.qty, 0);

                    return (
                      <div key={slot.id} className="card border-2 border-gold/20">
                        {/* Slot header */}
                        <div className="flex items-center justify-between mb-5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-gold">
                              Appointment {slots.length > 1 ? index + 1 : ""}
                            </span>
                          </div>
                          {slots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeSlot(slot.id)}
                              className="text-xs text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path d="M18 6 6 18M6 6l12 12"/>
                              </svg>
                              Remove
                            </button>
                          )}
                        </div>

                        {/* Service selection */}
                        <div className="mb-5">
                          <p className="text-sm font-medium text-charcoal mb-3">Choose Services</p>

                          {/* Search */}
                          <div className="relative mb-3">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gold/60 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                            </svg>
                            <input
                              type="text"
                              value={slot.searchQuery}
                              onChange={(e) => updateSlot(slot.id, { searchQuery: e.target.value })}
                              placeholder="Search services…"
                              className="w-full pl-9 pr-9 py-2.5 rounded-full border border-gray-200 bg-gray-50 text-charcoal text-sm placeholder-gray-400 focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold/30 transition-all"
                            />
                            {slot.searchQuery && (
                              <button
                                type="button"
                                onClick={() => updateSlot(slot.id, { searchQuery: "" })}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-charcoal"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                  <path d="M18 6 6 18M6 6l12 12"/>
                                </svg>
                              </button>
                            )}
                          </div>

                          {/* Category Tabs */}
                          {!isSearching && (
                            <div className="flex flex-wrap gap-2 mb-4">
                              {dealCollections.map((col) => {
                                const color = getDealCollectionColor(col);
                                const isActive = slot.activeCategory === col;
                                return (
                                  <button
                                    key={col}
                                    type="button"
                                    onClick={() => updateSlot(slot.id, { activeCategory: col })}
                                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all text-white ${isActive ? "shadow-lg ring-2 ring-white ring-offset-1" : "opacity-85 hover:opacity-100"}`}
                                    style={{ backgroundColor: color }}
                                  >
                                    ✦ {col}
                                  </button>
                                );
                              })}
                              {categories.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => updateSlot(slot.id, { activeCategory: cat })}
                                  className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                                    slot.activeCategory === cat
                                      ? "bg-gold text-white shadow-md"
                                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                  }`}
                                >
                                  {cat}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Deal cards */}
                          {!isSearching && isDealCollection && (
                            <div className="space-y-3 mb-2">
                              {deals.filter((d) => d.collection === slot.activeCategory).map((deal) => {
                                const allAdded = deal.service_ids.every((id) => (slot.selectedServices[id] ?? 0) > 0);
                                return (
                                  <div key={deal.id} className={`rounded-xl border p-4 transition-all ${allAdded ? "border-gold bg-gold/5" : "border-gray-100 bg-white"}`}>
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-charcoal">{deal.name}</p>
                                        {deal.services.length > 0 && (
                                          <ul className="mt-1.5 space-y-0.5">
                                            {deal.services.map((s, i) => (
                                              <li key={i} className="flex items-start gap-1.5 text-xs text-gray-500">
                                                <span className="text-gold flex-shrink-0 mt-px">✓</span>
                                                {s.name}
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                        <div className="flex items-center gap-3 mt-3">
                                          {deal.original_price > 0 && deal.final_price !== deal.original_price && (
                                            <span className="text-sm text-gray-400 line-through">Rs. {deal.original_price.toLocaleString()}</span>
                                          )}
                                          <span className="text-gold font-bold">Rs. {deal.final_price.toLocaleString()}</span>
                                          {deal.discount_percent !== null && (
                                            <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                                              {deal.discount_percent}% off
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deal.service_ids.forEach((id) => {
                                            if (!(slot.selectedServices[id] ?? 0)) {
                                              updateSlot(slot.id, {
                                                selectedServices: { ...slots.find((s) => s.id === slot.id)!.selectedServices, [id]: 1 },
                                              });
                                            }
                                          });
                                        }}
                                        className={`flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium transition-all ${allAdded ? "bg-gold text-white" : "border-2 border-gold text-gold hover:bg-gold hover:text-white"}`}
                                      >
                                        {allAdded ? "Added ✓" : "Add Deal"}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Service cards */}
                          {isSearching && filteredServices.length === 0 && (
                            <p className="text-center text-gray-400 py-6 text-sm">No services found for &ldquo;{slot.searchQuery}&rdquo;</p>
                          )}
                          {(!isDealCollection || isSearching) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {filteredServices.map((service) => {
                                const qty = slot.selectedServices[service.id] || 0;
                                const isSelected = qty > 0;
                                return (
                                  <div
                                    key={service.id}
                                    className={`relative text-left p-4 rounded-lg border transition-all ${
                                      isSelected ? "border-gold bg-gold/5 shadow-sm" : "border-gray-100 bg-white hover:border-gold/30"
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex-1 min-w-0 cursor-pointer" onClick={() => addService(slot.id, service.id)}>
                                        <p className={`font-medium text-sm ${isSelected ? "text-charcoal" : "text-gray-700"}`}>
                                          {service.name}
                                        </p>
                                        {service.description && (
                                          <ul className="mt-1.5 space-y-0.5">
                                            {service.description.split(" · ").map((item) => (
                                              <li key={item} className="flex items-start gap-1.5 text-xs text-gray-500">
                                                <span className="text-gold flex-shrink-0 mt-px">✓</span>
                                                {item}
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                        <div className="flex items-center gap-3 mt-2">
                                          <span className="text-gold font-semibold text-sm">
                                            Rs. {service.price.toLocaleString()}{service.price_max ? ` – ${service.price_max.toLocaleString()}` : ""}
                                          </span>
                                          {service.duration > 0 && (
                                            <span className="text-xs text-gray-400">
                                              {service.duration_max ? `${service.duration}–${service.duration_max}` : service.duration} min
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                      {isSelected ? (
                                        <div className="flex items-center gap-1 flex-shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => removeOne(slot.id, service.id)}
                                            className="w-7 h-7 rounded-full border border-gold text-gold flex items-center justify-center text-lg leading-none hover:bg-gold hover:text-white transition-colors"
                                          >−</button>
                                          <span className="w-6 text-center text-sm font-bold text-charcoal tabular-nums">{qty}</span>
                                          <button
                                            type="button"
                                            onClick={() => addService(slot.id, service.id)}
                                            className="w-7 h-7 rounded-full bg-gold text-white flex items-center justify-center text-lg leading-none hover:bg-gold/80 transition-colors"
                                          >+</button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => addService(slot.id, service.id)}
                                          className="w-7 h-7 rounded-full border-2 border-gray-300 flex items-center justify-center flex-shrink-0 text-gray-300 hover:border-gold hover:text-gold transition-colors text-xl leading-none"
                                        >+</button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Selected summary */}
                          {selectedDetails.length > 0 && (
                            <div className="mt-4 p-4 bg-gold/5 border border-gold/20 rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-medium text-charcoal">
                                  {selectedDetails.reduce((n, s) => n + s.qty, 0)} service{selectedDetails.reduce((n, s) => n + s.qty, 0) !== 1 ? "s" : ""}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => updateSlot(slot.id, { selectedServices: {} })}
                                  className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                                >
                                  Clear
                                </button>
                              </div>
                              <div className="space-y-1">
                                {selectedDetails.map((s) => (
                                  <div key={s.id} className="flex items-center justify-between text-sm gap-2">
                                    <span className="text-gray-600 flex-1 min-w-0 truncate">
                                      {s.name}{s.qty > 1 && <span className="ml-1 text-gold font-medium">×{s.qty}</span>}
                                    </span>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                      <span className="text-gray-500">Rs. {(s.price * s.qty).toLocaleString()}</span>
                                      <button
                                        type="button"
                                        onClick={() => removeOne(slot.id, s.id)}
                                        className="w-5 h-5 rounded-full bg-gray-200 hover:bg-red-100 hover:text-red-500 flex items-center justify-center text-gray-400 transition-colors"
                                      >×</button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                              <div className="mt-2 pt-2 border-t border-gold/20">
                                <p className="text-sm font-bold text-charcoal">Rs. {slotTotal.toLocaleString()}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Date & Time */}
                        <div>
                          <p className="text-sm font-medium text-charcoal mb-3">Date &amp; Time</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs text-gray-500 mb-1.5">Preferred Date *</label>
                              <input
                                type="date"
                                required
                                min={today}
                                value={slot.date}
                                onChange={(e) => {
                                  const newDate = e.target.value;
                                  const slots2 = getTimeSlots(newDate);
                                  updateSlot(slot.id, { date: newDate, time: slots2.includes(slot.time) ? slot.time : "" });
                                }}
                                className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition-all bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-gray-500 mb-1.5">Preferred Time *</label>
                              <select
                                required
                                value={slot.time}
                                onChange={(e) => updateSlot(slot.id, { time: e.target.value })}
                                className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition-all bg-white"
                              >
                                <option value="">Select time...</option>
                                {getTimeSlots(slot.date).map((t) => (
                                  <option key={t} value={t}>{t}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add another appointment */}
                <button
                  type="button"
                  onClick={addSlot}
                  className="mt-4 w-full py-3 border-2 border-dashed border-gold/40 text-gold rounded-xl text-sm font-medium hover:border-gold hover:bg-gold/5 transition-all flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>
                  </svg>
                  Add Another Appointment (different date)
                </button>
              </div>

              {/* Notes + Submit */}
              <div className="card">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Special Requests</label>
                  <textarea
                    value={contact.notes}
                    onChange={(e) => setContact({ ...contact, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-gold focus:ring-2 focus:ring-gold/20 outline-none transition-all bg-white resize-none"
                    placeholder="Any special requests or notes..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || totalServices === 0}
                  className="btn-gold w-full text-base sm:text-lg py-4 mt-4 disabled:opacity-50"
                >
                  {loading ? (
                    "Booking..."
                  ) : totalServices === 0 ? (
                    "Select at least one service"
                  ) : slots.length > 1 ? (
                    <>
                      <span className="sm:hidden">Confirm {slots.length} Appointments — Rs. {grandTotal.toLocaleString()}</span>
                      <span className="hidden sm:inline">Confirm {slots.length} Appointments — Rs. {grandTotal.toLocaleString()}</span>
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">Confirm — Rs. {grandTotal.toLocaleString()}</span>
                      <span className="hidden sm:inline">Confirm Booking — Rs. {grandTotal.toLocaleString()}</span>
                    </>
                  )}
                </button>

                <div className="text-center mt-4">
                  <p className="text-gray-400 text-sm">Or book via</p>
                  <a
                    href="https://wa.me/923344198243?text=Hi!%20I%20would%20like%20to%20book%20an%20appointment"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-2 text-green-600 hover:text-green-700 font-medium"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    WhatsApp: 0334 4198243
                  </a>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>

      <Footer />
    </>
  );
}
