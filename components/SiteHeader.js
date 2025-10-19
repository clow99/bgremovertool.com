"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import AuthButton from "@/components/AuthButton";

const navigation = [
  { name: "Features", href: "/#features" },
  { name: "How it works", href: "/#how-it-works" },
  { name: "Pricing", href: "/#pricing" },
  { name: "FAQ", href: "/#faq" },
];

const CREDIT_FALLBACK = {
  credits: null,
  lastRemovalAt: null,
  concurrencyEnabled: false,
};

export default function SiteHeader() {
  const { status } = useSession();
  const [creditInfo, setCreditInfo] = useState(CREDIT_FALLBACK);
  const [loadingCredits, setLoadingCredits] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  const loadCreditInfo = useCallback(async () => {
    setLoadingCredits(true);
    try {
      const response = await fetch("/api/credits", { cache: "no-store" });
      if (!response.ok) throw new Error("Failed to load credits");
      const data = await response.json();
      setCreditInfo({
        credits: Number.isFinite(Number(data?.credits))
          ? Number(data.credits)
          : null,
        lastRemovalAt: data?.lastRemovalAt || null,
        concurrencyEnabled: Boolean(data?.concurrencyEnabled),
      });
    } catch (error) {
      console.error("Failed to fetch credit details", error);
    } finally {
      setLoadingCredits(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleCreditsUpdate = (event) => {
      if (typeof event.detail === "number") {
        setCreditInfo((prev) => ({ ...prev, credits: event.detail }));
      }
    };
    const handleRefresh = () => {
      if (status === "authenticated") {
        loadCreditInfo();
      }
    };
    const handleConcurrency = (event) => {
      if (typeof event.detail === "boolean") {
        setCreditInfo((prev) => ({
          ...prev,
          concurrencyEnabled: event.detail,
        }));
      }
    };
    window.addEventListener("credits:update", handleCreditsUpdate);
    window.addEventListener("credits:refresh", handleRefresh);
    window.addEventListener("concurrency:update", handleConcurrency);
    return () => {
      window.removeEventListener("credits:update", handleCreditsUpdate);
      window.removeEventListener("credits:refresh", handleRefresh);
      window.removeEventListener("concurrency:update", handleConcurrency);
    };
  }, [status, loadCreditInfo]);

  useEffect(() => {
    if (status === "authenticated") {
      loadCreditInfo();
      return;
    }
    if (status === "unauthenticated") {
      setCreditInfo({
        credits: 0,
        lastRemovalAt: null,
        concurrencyEnabled: false,
      });
      setLoadingCredits(false);
      setMenuOpen(false);
    }
  }, [status, loadCreditInfo]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClick = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    if (status === "loading") return;
    setMenuOpen((prev) => {
      const next = !prev;
      if (!prev && status === "authenticated") {
        loadCreditInfo();
      }
      return next;
    });
  };

  const formatLastUsage = useCallback((isoString) => {
    if (!isoString) return "No usage yet";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "No usage yet";
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }, []);

  const creditLabel = useMemo(() => {
    if (status === "authenticated") {
      if (loadingCredits) return "Loading credits…";
      if (typeof creditInfo.credits === "number")
        return `${creditInfo.credits} credit${
          creditInfo.credits === 1 ? "" : "s"
        }`;
      return "Credits unavailable";
    }
    if (status === "loading") return "Checking account…";
    return "0 credits";
  }, [status, loadingCredits, creditInfo.credits]);

  const concurrencyLabel = creditInfo.concurrencyEnabled
    ? "Enabled"
    : "Disabled";
  const lastUsageLabel = useMemo(
    () => formatLastUsage(creditInfo.lastRemovalAt),
    [creditInfo.lastRemovalAt, formatLastUsage]
  );

  return (
    <header className="relative z-10 flex flex-wrap items-center justify-between gap-6 pt-10">
      <Link
        href="/"
        className="flex items-center gap-3 text-lg font-semibold tracking-tight text-white hover:opacity-90 transition"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 128 128"
          className="w-8 h-8"
        >
          <defs>
            <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                style={{ stopColor: "#6366f1", stopOpacity: 1 }}
              />
              <stop
                offset="50%"
                style={{ stopColor: "#0ea5e9", stopOpacity: 1 }}
              />
              <stop
                offset="100%"
                style={{ stopColor: "#10b981", stopOpacity: 1 }}
              />
            </linearGradient>
          </defs>
          <circle cx="64" cy="64" r="60" fill="url(#grad1)" />
          <g transform="translate(64, 64)">
            <rect
              x="-32"
              y="-24"
              width="64"
              height="48"
              rx="4"
              fill="white"
              opacity="0.95"
            />
            <path
              d="M -28,-8 L -16,-20 L -4,-8 L 8,-16 L 20,-4 L 28,-4 L 28,16 L -28,16 Z"
              fill="#94a3b8"
              opacity="0.6"
            />
            <circle cx="-12" cy="-12" r="6" fill="#fbbf24" opacity="0.8" />
            <g opacity="0.9">
              <path d="M 12,-24 L 32,-24 L 32,20 L 12,20 Z" fill="white" />
              <pattern
                id="checker"
                x="0"
                y="0"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
              >
                <rect x="0" y="0" width="4" height="4" fill="#e2e8f0" />
                <rect x="4" y="4" width="4" height="4" fill="#e2e8f0" />
                <rect x="0" y="4" width="4" height="4" fill="#cbd5e1" />
                <rect x="4" y="0" width="4" height="4" fill="#cbd5e1" />
              </pattern>
              <rect
                x="12"
                y="-24"
                width="20"
                height="44"
                fill="url(#checker)"
                opacity="0.6"
              />
            </g>
            <circle cx="24" cy="-16" r="2" fill="white" />
            <circle cx="28" cy="-8" r="1.5" fill="white" opacity="0.8" />
            <circle cx="20" cy="-20" r="1" fill="white" opacity="0.9" />
          </g>
        </svg>
        <span>BGRemover</span>
      </Link>

      <nav className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
        {navigation.map((item) => (
          <Link
            key={item.name}
            href={item.href}
            className="transition hover:text-white/90"
          >
            {item.name}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-4">
        <div className="relative">
          <button
            type="button"
            ref={triggerRef}
            onClick={toggleMenu}
            disabled={status === "loading"}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur-sm transition hover:border-white/30 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
            aria-expanded={menuOpen}
            aria-haspopup="true"
          >
            <span>{creditLabel}</span>
            <svg
              className={`h-3 w-3 transition-transform ${
                menuOpen ? "rotate-180" : ""
              }`}
              viewBox="0 0 12 12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden
            >
              <path
                d="M2.25 4.5 6 8.25 9.75 4.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {menuOpen && (
            <div
              ref={dropdownRef}
              className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/10 bg-slate-950/95 p-4 text-sm text-slate-200 shadow-2xl"
              role="menu"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">
                Credits overview
              </p>
              <div className="mt-3 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span>Available</span>
                  <span className="font-semibold text-white">
                    {typeof creditInfo.credits === "number"
                      ? creditInfo.credits
                      : "—"}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span>Last usage</span>
                  <span className="text-right text-slate-300">
                    {lastUsageLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span>Concurrent jobs</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      creditInfo.concurrencyEnabled
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "bg-slate-700/40 text-slate-300"
                    }`}
                  >
                    {concurrencyLabel}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <Link
                  href="/#pricing"
                  className="text-xs font-semibold text-indigo-200 transition hover:text-indigo-100"
                >
                  View pricing
                </Link>
                <button
                  type="button"
                  onClick={() => loadCreditInfo()}
                  className="text-xs font-medium text-slate-400 transition hover:text-slate-200"
                >
                  Refresh
                </button>
              </div>
            </div>
          )}
        </div>
        <Link
          href="/#demo"
          className="hidden rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-white/30 hover:text-white/90 md:inline-flex"
        >
          Try demo
        </Link>
        <AuthButton />
      </div>
    </header>
  );
}
