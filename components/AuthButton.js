"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";

function getInitials(name) {
  if (!name) return "👤";
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function AuthButton() {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event) => {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("touchstart", handleClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("touchstart", handleClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (status === "loading") {
    return (
      <button className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
        Loading…
      </button>
    );
  }

  if (!session) {
    return (
      <button
        onClick={() => {
          if (window.umami) window.umami.track("sign-in-clicked");
          signIn("google");
        }}
        className="rounded-full bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400"
      >
        Sign in with Google
      </button>
    );
  }

  const name = session.user?.name || "Profile";
  const avatar = session.user?.image;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-white/20 hover:text-white"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="hidden text-sm font-medium text-slate-200 sm:inline">
          {name}
        </span>
        <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-indigo-500/30 text-xs font-semibold text-indigo-100">
          {avatar ? (
            <Image
              src={avatar}
              alt="Profile"
              fill
              className="object-cover"
              sizes="36px"
            />
          ) : (
            getInitials(name)
          )}
        </span>
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/10 bg-slate-900/95 p-2 shadow-xl backdrop-blur"
          role="menu"
        >
          <div className="rounded-xl bg-white/5 p-3">
            <p className="text-sm font-medium text-white">{name}</p>
            <p className="mt-1 truncate text-xs text-slate-400">
              {session.user?.email}
            </p>
          </div>
          <div className="mt-2 space-y-1" role="none">
            <a
              href="/dashboard"
              className="block rounded-xl px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 hover:text-white"
              role="menuitem"
            >
              Dashboard
            </a>
            <a
              href="/settings"
              className="block rounded-xl px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10 hover:text-white"
              role="menuitem"
            >
              Settings
            </a>
            <button
              onClick={() => {
                if (window.umami) window.umami.track("sign-out");
                signOut();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
              role="menuitem"
            >
              Sign out
              <span aria-hidden>↩</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
