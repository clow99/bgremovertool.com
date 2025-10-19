"use client";

import { useEffect, useState } from "react";

const BASE_CLASSES =
  "inline-flex items-center justify-center rounded-full font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60";

const VARIANT_CLASSES = {
  primary:
    "bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 text-slate-950 hover:brightness-110",
  outline:
    "border border-white/20 bg-transparent text-white hover:border-white/40 hover:text-emerald-100",
};

const SIZE_CLASSES = {
  sm: "px-4 py-2 text-xs",
  md: "px-6 py-3 text-sm",
};

export default function SubscribeButton({
  priceKey = "pro-monthly",
  label = "Subscribe $10/mo (250 credits)",
  successLabel = "Credits added!",
  variant = "primary",
  size = "md",
  className = "",
}) {
  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (status === "success" || status === "error") {
      const timer = setTimeout(() => {
        setStatus("idle");
        setErrorMessage("");
      }, 2800);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [status]);

  const handleClick = async () => {
    if (status === "loading") return;
    setStatus("loading");
    setErrorMessage("");

    if (window.umami)
      window.umami.track("subscription-clicked", { plan: priceKey });

    try {
      const response = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceKey }),
      });
      let data = {};
      try {
        data = await response.json();
      } catch (_) {
        data = {};
      }
      if (!response.ok) {
        throw new Error(data?.error || "Unable to start checkout right now.");
      }
      if (data?.url) {
        if (window.umami)
          window.umami.track("checkout-redirect", { plan: priceKey });
        window.location.href = data.url;
        return;
      }
      if (data?.success) {
        if (typeof data.creditsRemaining === "number") {
          window.dispatchEvent(
            new CustomEvent("credits:update", { detail: data.creditsRemaining })
          );
        }
        if (typeof data.concurrencyEnabled === "boolean") {
          window.dispatchEvent(
            new CustomEvent("concurrency:update", {
              detail: data.concurrencyEnabled,
            })
          );
        }
        window.dispatchEvent(new CustomEvent("credits:refresh"));
        if (window.umami)
          window.umami.track("credits-purchased", { plan: priceKey });
        setStatus("success");
        return;
      }
      throw new Error("Unexpected checkout response.");
    } catch (error) {
      console.error(error);
      if (window.umami)
        window.umami.track("checkout-error", { plan: priceKey });
      setErrorMessage(error.message || "Unable to start checkout right now.");
      setStatus("error");
    }
  };

  const displayLabel = (() => {
    switch (status) {
      case "loading":
        return "Redirecting…";
      case "success":
        return successLabel;
      case "error":
        return "Try again";
      default:
        return label;
    }
  })();

  const classes = [
    BASE_CLASSES,
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] || SIZE_CLASSES.md,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={status === "loading"}
        className={classes}
        aria-live="polite"
      >
        {displayLabel}
      </button>
      {errorMessage && <p className="text-xs text-rose-200">{errorMessage}</p>}
    </div>
  );
}
