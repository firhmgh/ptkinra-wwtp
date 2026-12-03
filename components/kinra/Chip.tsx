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
  { color: string; bg: string; border: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  good: {
    color: "var(--txt-good)",
    bg: "color-mix(in srgb, var(--good) 12%, transparent)",
    border: "color-mix(in srgb, var(--good) 45%, transparent)",
    Icon: CircleCheck,
  },
  warn: {
    color: "var(--warn)",
    bg: "color-mix(in srgb, var(--warn) 12%, transparent)",
    border: "color-mix(in srgb, var(--warn) 45%, transparent)",
    Icon: TriangleAlert,
  },
  serious: {
    color: "var(--serious)",
    bg: "color-mix(in srgb, var(--serious) 12%, transparent)",
    border: "color-mix(in srgb, var(--serious) 45%, transparent)",
    Icon: TrendingDown,
  },
  crit: {
    color: "var(--txt-bad)",
    bg: "color-mix(in srgb, var(--crit) 12%, transparent)",
    border: "color-mix(in srgb, var(--crit) 45%, transparent)",
    Icon: CircleX,
  },
  info: {
    color: "var(--biru)",
    bg: "color-mix(in srgb, var(--biru) 12%, transparent)",
    border: "color-mix(in srgb, var(--biru) 45%, transparent)",
    Icon: Info,
  },
  brand: {
    color: "var(--brand)",
    bg: "color-mix(in srgb, var(--brand) 12%, transparent)",
    border: "color-mix(in srgb, var(--brand) 45%, transparent)",
    Icon: Sparkles,
  },
  na: {
    color: "var(--muted)",
    bg: "color-mix(in srgb, var(--muted) 12%, transparent)",
    border: "color-mix(in srgb, var(--muted) 40%, transparent)",
    Icon: CircleDot,
  },
};

export function Chip({ tone = "info", label, className = "" }: ChipProps) {
  const cfg = TONE_MAP[tone] || TONE_MAP.info;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 h-[22px] rounded-full text-[11.5px] font-semibold whitespace-nowrap ${className}`}
      style={{
        color: cfg.color,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.border}`,
      }}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
