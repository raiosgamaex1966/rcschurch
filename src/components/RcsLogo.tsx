"use client";

import React from "react";

interface RcsLogoProps {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  onDark?: boolean;
}

export function RcsLogo({
  compact = false,
  size = "md",
  subtitle = "CRM & Gestão",
  onDark = false,
}: RcsLogoProps) {
  const dim = size === "lg" ? 44 : size === "sm" ? 30 : 36;
  return (
    <div className="inline-flex items-center gap-2.5 select-none min-w-0">
      <div
        className="shrink-0 flex items-center justify-center rounded-[12px] relative overflow-hidden"
        style={{
          width: dim,
          height: dim,
          background:
            "linear-gradient(135deg, var(--sig) 0%, #0d6a53 60%, #092c24 100%)",
          boxShadow:
            "inset 0 1px 0 rgba(255,255,255,0.42), 0 8px 20px -8px rgba(52,195,152,0.55)",
        }}
      >
        <svg
          width={Math.round(dim * 0.64)}
          height={Math.round(dim * 0.64)}
          viewBox="0 0 28 28"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Outer interlocking cell ring */}
          <circle
            cx="14"
            cy="14"
            r="10.5"
            stroke="#f1faf6"
            strokeWidth="1.9"
            strokeOpacity="0.9"
          />
          {/* Minimalist cross + cell center */}
          <path
            d="M14 6.5V21.5M8.5 12H19.5"
            stroke="#ffffff"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* 3 organic cell-group nodes */}
          <circle cx="14" cy="6.5" r="2" fill="#d8fff1" />
          <circle cx="8.5" cy="12" r="1.7" fill="#d8fff1" />
          <circle cx="19.5" cy="12" r="1.7" fill="#d8fff1" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-bold tracking-tight truncate whitespace-nowrap ${
              onDark ? "text-[#f1f8f5]" : "text-[var(--ink)]"
            } ${size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-[16px]"}`}
          >
            RCS{" "}
            <span className={onDark ? "text-[#56d7ae]" : "text-[var(--sig-text)]"}>
              Church
            </span>
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium truncate whitespace-nowrap tracking-wide ${
                onDark ? "text-[#c3dad2]" : "text-[var(--muted)]"
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
