"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

interface CustomerInfo { name: string; }

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/customer")
      .then((r) => r.json())
      .then((data) => setCustomer(data.customer ? { name: data.customer.name } : null))
      .catch(() => {});
  }, [pathname]);

  // Transparent navbar only on homepage hero
  const isHome = pathname === "/";

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const links = [
    { href: "/", label: "Home" },
    { href: "/services", label: "Services" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
  ];

  const isTransparent = isHome && !scrolled && !open;

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isTransparent
          ? "bg-transparent"
          : "bg-white/96 backdrop-blur-xl shadow-sm border-b border-gray-100"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <Link href="/" className="flex items-center gap-3">
            {/* Logo image only on desktop */}
            <Image
              src="/logo.jpeg"
              alt="Uzay Beauty Hub"
              width={40}
              height={40}
              className="hidden sm:block rounded-lg flex-shrink-0"
            />
            {/* Mobile: just the elegant wordmark */}
            <span
              className={`font-heading text-lg sm:text-xl font-bold transition-colors duration-300 ${
                isTransparent ? "text-white" : "text-charcoal"
              }`}
            >
              Uzay Beauty Hub
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-8">
            {links.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`font-medium transition-colors duration-200 relative ${
                    isTransparent
                      ? isActive
                        ? "text-gold"
                        : "text-white/90 hover:text-gold"
                      : isActive
                      ? "text-gold"
                      : "text-charcoal hover:text-gold"
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-gold rounded-full" />
                  )}
                </Link>
              );
            })}
            {customer ? (
              <Link
                href="/account"
                className={`flex items-center gap-1.5 font-medium transition-colors duration-200 text-sm ${
                  isTransparent ? "text-white/90 hover:text-gold" : "text-charcoal hover:text-gold"
                }`}
              >
                <span className="w-6 h-6 rounded-full bg-gold text-white flex items-center justify-center text-xs font-bold">
                  {customer.name.charAt(0).toUpperCase()}
                </span>
                {customer.name.split(" ")[0]}
              </Link>
            ) : (
              <Link
                href="/account/login"
                className={`font-medium transition-colors duration-200 text-sm ${
                  isTransparent ? "text-white/90 hover:text-gold" : "text-charcoal hover:text-gold"
                }`}
              >
                Sign In
              </Link>
            )}
            <Link href="/book" className="btn-gold text-sm">
              Book Now
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            onClick={() => setOpen(!open)}
            className={`md:hidden p-2 transition-colors ${
              isTransparent ? "text-white" : "text-charcoal"
            }`}
            aria-label="Toggle menu"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              {open ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile nav with slide animation */}
        <div
          className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${
            open ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <div className="pb-4 border-t border-cream-dark">
            {links.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`block py-3 px-4 font-medium transition-colors ${
                    isActive
                      ? "text-gold bg-gold/5"
                      : "text-charcoal hover:text-gold hover:bg-cream"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="px-4 pt-2 flex flex-col gap-2">
              {customer ? (
                <Link
                  href="/account"
                  onClick={() => setOpen(false)}
                  className="py-3 px-4 font-medium text-charcoal hover:text-gold hover:bg-cream transition-colors flex items-center gap-2"
                >
                  <span className="w-6 h-6 rounded-full bg-gold text-white flex items-center justify-center text-xs font-bold">
                    {customer.name.charAt(0).toUpperCase()}
                  </span>
                  My Account
                </Link>
              ) : (
                <Link
                  href="/account/login"
                  onClick={() => setOpen(false)}
                  className="py-3 px-4 font-medium text-charcoal hover:text-gold hover:bg-cream transition-colors"
                >
                  Sign In
                </Link>
              )}
              <Link
                href="/book"
                onClick={() => setOpen(false)}
                className="btn-gold text-sm block text-center"
              >
                Book Now
              </Link>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
