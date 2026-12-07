"use client";

import React, { useEffect } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

interface KinraToastProps {
  message: string | null;
  type?: "ok" | "err";
  onClose: () => void;
  durationMs?: number;
}

export function KinraToast({
  message,
  type = "ok",
  onClose,
  durationMs = 4000,
}: KinraToastProps) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, durationMs);
    return () => clearTimeout(t);
  }, [message, durationMs, onClose]);

  if (!message) return null;

  const isErr = type === "err";

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-5 right-5 z-[60] max-w-sm w-[calc(100vw-2.5rem)] no-print"
    >
      <div
        className="flex items-start gap-2.5 px-4 py-3 rounded-[12px] bg-surface border shadow-lg text-xs font-semibold"
        style={{
          borderColor: isErr ? "var(--crit)" : "var(--good)",
          color: isErr ? "var(--txt-bad)" : "var(--txt-good)",
        }}
      >
        {isErr ? (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <span className="flex-1 leading-relaxed">{message}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="text-muted hover:text-ink shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
