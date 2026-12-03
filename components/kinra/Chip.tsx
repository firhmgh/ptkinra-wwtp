"use client";

import React from "react";
import {
  CircleCheck,
  TriangleAlert,
  TrendingDown,
  CircleX,
  CircleDot,
  Info,
  Sparkles,
} from "lucide-react";
import type { ChipTone } from "@/lib/types";

interface ChipProps {
  tone?: ChipTone;
  label: string;
  className?: string;
}

const TONE_MAP: Record<
  ChipTone,
  {
    iconColor: string;
    textColor: string;
    bg: string;
    border: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  good: {
    iconColor: "var(--good)",
    textColor: "var(--ink-2)",
    bg: "var(--surface-2)",
    border: "var(--line-2)",
    Icon: CircleCheck,
  },
  warn: {
    iconColor: "var(--warn)",
    textColor: "var(--ink-2)",
    bg: "var(--surface-2)",
    border: "var(--line-2)",
    Icon: TriangleAlert,
  },
  serious: {
    iconColor: "var(--serious)",
    textColor: "var(--ink)",
    bg: "color-mix(in srgb, var(--serious) 6%, var(--surface-2))",
    border: "color-mix(in srgb, var(--serious) 25%, var(--line-2))",
    Icon: TrendingDown,
  },
  crit: {
    iconColor: "var(--crit)",
    textColor: "var(--txt-bad)",
    bg: "color-mix(in srgb, var(--crit) 6%, var(--surface-2))",
    border: "color-mix(in srgb, var(--crit) 28%, var(--line-2))",
    Icon: CircleX,
  },
  info: {
    iconColor: "var(--muted)",
    textColor: "var(--ink-2)",
    bg: "var(--surface-2)",
    border: "var(--line-2)",
    Icon: Info,
  },
  brand: {
    iconColor: "var(--brand)",
    textColor: "var(--ink-2)",
    bg: "var(--surface-2)",
    border: "var(--line-2)",
    Icon: Sparkles,
  },
  na: {
    iconColor: "var(--muted)",
    textColor: "var(--muted)",
    bg: "var(--surface-2)",
    border: "var(--line)",
    Icon: CircleDot,
  },
};

export function Chip({ tone = "info", label, className = "" }: ChipProps) {
  const cfg = TONE_MAP[tone] || TONE_MAP.info;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 h-[22px] rounded-md text-[11.5px] font-medium whitespace-nowrap ${className}`}
      style={{
        color: cfg.textColor,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <span style={{ color: cfg.iconColor }} className="inline-flex shrink-0">
        <Icon className="w-3 h-3" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </span>
  );
}
