"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

/* ── Toast System ────────────────────────────────────────── */
type ToastTone = "good" | "bad" | "info";
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, tone: ToastTone = "good") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
        {items.map((item) => {
          const Icon =
            item.tone === "bad"
              ? AlertCircle
              : item.tone === "info"
              ? Info
              : CheckCircle2;
          const color =
            item.tone === "bad"
              ? "text-[var(--bad)]"
              : item.tone === "info"
              ? "text-[var(--info)]"
              : "text-[var(--good)]";
          return (
            <div
              key={item.id}
              className="rcs-panel pointer-events-auto rounded-2xl px-4 py-3 flex items-center gap-3 text-sm text-[var(--ink)] animate-[fadeIn_0.2s_ease-out]"
            >
              <Icon className={`w-4 h-4 shrink-0 ${color}`} />
              <span className="flex-1 leading-snug">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="text-[var(--muted)] hover:text-[var(--ink)] p-0.5 cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/* ── Badge ───────────────────────────────────────────────── */
export type BadgeTone = "good" | "warn" | "bad" | "info" | "sig" | "neutral";

const BADGE_STYLES: Record<BadgeTone, string> = {
  good: "bg-[var(--good-soft)] text-[var(--good)]",
  warn: "bg-[var(--warn-soft)] text-[var(--warn)]",
  bad: "bg-[var(--bad-soft)] text-[var(--bad)]",
  info: "bg-[var(--info-soft)] text-[var(--info)]",
  sig: "bg-[var(--sig-soft)] text-[var(--sig-text)]",
  neutral: "bg-[var(--well)] text-[var(--muted)] border border-[var(--line)]",
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide whitespace-nowrap ${BADGE_STYLES[tone]} ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />}
      {children}
    </span>
  );
}

/* ── KPI Card ────────────────────────────────────────────── */
export function KpiCard({
  label,
  value,
  hint,
  icon,
  trend,
  trendTone = "good",
  accent = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  trend?: string;
  trendTone?: BadgeTone;
  accent?: boolean;
}) {
  return (
    <div
      className={`rcs-card p-4 sm:p-5 flex flex-col justify-between gap-3 relative overflow-hidden ${
        accent ? "ring-1 ring-[var(--sig)]/40" : ""
      }`}
    >
      {accent && (
        <div
          className="absolute -right-10 -top-10 w-28 h-28 rounded-full pointer-events-none opacity-20 blur-2xl"
          style={{ background: "var(--sig)" }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted)] tracking-wide">
          {label}
        </span>
        <div className="w-8 h-8 rounded-xl bg-[var(--well)] border border-[var(--line)] flex items-center justify-center text-[var(--sig-text)] shrink-0">
          {icon}
        </div>
      </div>
      <div>
        <div className="font-mono-num text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--ink)] leading-tight">
          {value}
        </div>
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {trend && <Badge tone={trendTone}>{trend}</Badge>}
          {hint && <span className="text-[11px] text-[var(--muted)]">{hint}</span>}
        </div>
      </div>
    </div>
  );
}

/* ── Page Header ─────────────────────────────────────────── */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] font-semibold uppercase tracking-widest text-[var(--sig-text)] mb-1">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--ink)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
      )}
    </div>
  );
}

/* ── Modal ───────────────────────────────────────────────── */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`rcs-panel w-full ${maxWidth} rounded-[24px] max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--line)]">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[var(--ink)] tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--muted)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[var(--well)] hover:bg-[var(--card-2)] flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] transition-colors shrink-0 cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/* ── Form Label Field ────────────────────────────────────── */
export function Field({
  label,
  required,
  children,
  className = "",
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      <span className="block text-xs font-medium text-[var(--ink-2)]">
        {label}
        {required && <span className="text-[var(--sig-text)] ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

/* ── Empty State ─────────────────────────────────────────── */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rcs-card p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-[var(--well)] border border-[var(--line)] flex items-center justify-center text-[var(--muted)]">
        {icon}
      </div>
      <div>
        <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
        <p className="text-xs text-[var(--muted)] mt-1 max-w-sm mx-auto">
          {description}
        </p>
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/* ── Loading Spinner Skeleton ────────────────────────────── */
export function GlassLoader({ label = "Carregando dados da RCS Church..." }: { label?: string }) {
  return (
    <div className="rcs-card p-12 flex flex-col items-center justify-center gap-3 text-[var(--muted)]">
      <div className="w-7 h-7 rounded-full border-2 border-[var(--line-2)] border-t-[var(--sig)] animate-spin" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}
