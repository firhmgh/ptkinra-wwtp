"use client";

import React from "react";
import Link from "next/link";

export interface KinraTabItem {
  id: string;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  href?: string;
}

interface KinraTabsProps {
  items: KinraTabItem[];
  activeId: string;
  onChange?: (id: string) => void;
  ariaLabel?: string;
}

export function KinraTabs({
  items,
  activeId,
  onChange,
  ariaLabel = "Navigasi Tab",
}: KinraTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-surface border border-[var(--line-2)] max-w-full"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        const Icon = item.icon;
        const baseClass = `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs font-semibold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 ${
          item.disabled
            ? "opacity-45 cursor-not-allowed text-muted"
            : active
            ? "bg-tosca text-white shadow-sm"
            : "text-ink-2 hover:bg-[color-mix(in_srgb,var(--tosca)_10%,transparent)] hover:text-tosca cursor-pointer"
        }`;

        const inner = (
          <>
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full leading-none ${
                  active ? "bg-white/20 text-white" : "bg-surface-2 text-muted"
                }`}
              >
                {item.count}
              </span>
            )}
          </>
        );

        if (item.href && !item.disabled) {
          return (
            <Link
              key={item.id}
              href={item.href}
              role="tab"
              aria-selected={active}
              className={baseClass}
            >
              {inner}
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => !item.disabled && onChange?.(item.id)}
            className={baseClass}
          >
            {inner}
          </button>
        );
      })}
    </div>
  );
}
