"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { SessionProvider } from "next-auth/react";

type Theme = "light" | "dark";

interface ThemeCtx {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeCtx>({ theme: "light", toggleTheme: () => {} });

interface ToastItem {
  id: number;
  message: string;
  kind: "ok" | "err" | "info";
}

interface ToastCtx {
  pushToast: (message: string, kind?: ToastItem["kind"]) => void;
}

const ToastContext = createContext<ToastCtx>({ pushToast: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export function useToast() {
  return useContext(ToastContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const saved = window.localStorage.getItem("obsidrax-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: Theme = saved === "dark" || (!saved && prefersDark) ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      window.localStorage.setItem("obsidrax-theme", next);
      return next;
    });
  }, []);

  const pushToast = useCallback((message: string, kind: ToastItem["kind"] = "ok") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <SessionProvider>
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <ToastContext.Provider value={{ pushToast }}>
          {children}
          <div
            aria-live="polite"
            className="fixed bottom-5 left-1/2 z-50 flex w-[min(420px,calc(100vw-24px))] -translate-x-1/2 flex-col gap-2 pointer-events-none"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                role={t.kind === "err" ? "alert" : "status"}
                className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--text)] px-4 py-3 text-sm font-semibold text-[var(--card)] shadow-xl"
              >
                <span
                  className={
                    t.kind === "err"
                      ? "h-2.5 w-2.5 rounded-full bg-rose-400"
                      : t.kind === "info"
                      ? "h-2.5 w-2.5 rounded-full bg-sky-400"
                      : "h-2.5 w-2.5 rounded-full bg-emerald-400"
                  }
                />
                <span>{t.message}</span>
              </div>
            ))}
          </div>
        </ToastContext.Provider>
      </ThemeContext.Provider>
    </SessionProvider>
  );
}
