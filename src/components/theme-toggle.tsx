"use client";

import { useState } from "react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    // Lazy initializer: safe to read DOM here because this only runs on the client
    if (typeof document !== "undefined") {
      return document.documentElement.classList.contains("dark") ? "dark" : "light";
    }
    return "light";
  });

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage may be unavailable; theme still applies for this session
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="btn btn-ghost btn-sm"
      style={{
        width: 44,
        height: 44,
        padding: 0,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "var(--radius-sm)",
        flexShrink: 0,
      }}
    >
      {theme === "dark" ? (
        /* Sun icon */
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="10" cy="10" r="4" />
          <line x1="10" y1="1" x2="10" y2="3" />
          <line x1="10" y1="17" x2="10" y2="19" />
          <line x1="1" y1="10" x2="3" y2="10" />
          <line x1="17" y1="10" x2="19" y2="10" />
          <line x1="3.22" y1="3.22" x2="4.64" y2="4.64" />
          <line x1="15.36" y1="15.36" x2="16.78" y2="16.78" />
          <line x1="3.22" y1="16.78" x2="4.64" y2="15.36" />
          <line x1="15.36" y1="4.64" x2="16.78" y2="3.22" />
        </svg>
      ) : (
        /* Moon icon */
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M17.5 10.9A7.5 7.5 0 0 1 9.1 2.5a7.5 7.5 0 1 0 8.4 8.4z" />
        </svg>
      )}
    </button>
  );
}
