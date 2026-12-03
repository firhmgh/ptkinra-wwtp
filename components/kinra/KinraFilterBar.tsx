"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterFieldConfig {
  key: string;
  label: string;
  allLabel?: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

interface SearchableSelectProps {
  label: string;
  allLabel?: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

export function SearchableSelect({
  label,
  allLabel = "Semua",
  options,
  value,
  onChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const selectedLabel = useMemo(() => {
    if (!value) return allLabel;
    return options.find((o) => o.value === value)?.label || allLabel;
  }, [value, options, allLabel]);

  return (
    <div ref={containerRef} className="relative min-w-[165px] flex-1">
      <label className="field-label text-[10px] mb-1">{label}</label>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setSearch("");
        }}
        aria-expanded={open}
        className={`w-full min-h-[38px] px-3 rounded-[10px] bg-surface-2 border text-left text-xs flex items-center justify-between gap-2 transition-all ${
          open
            ? "border-brand ring-4 ring-[rgba(0,129,135,0.14)] text-ink"
            : "border-[var(--line-2)] text-ink hover:border-brand/60"
        }`}
      >
        <span className={`truncate ${value ? "font-semibold text-ink" : "text-muted"}`}>
          {selectedLabel}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform ${
            open ? "rotate-180 text-brand" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 min-w-[230px] rounded-[12px] bg-surface border border-[var(--line-2)] shadow-xl z-40 p-2 space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-brand absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik untuk mencari..."
              className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-surface-2 border border-brand/60 text-xs text-ink focus:outline-none focus:border-brand"
              autoFocus
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-0.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                !value
                  ? "bg-surface-3 font-semibold text-ink italic"
                  : "text-ink-2 hover:bg-surface-2 italic"
              }`}
            >
              <span className="truncate">{allLabel}</span>
              {!value && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
            </button>

            {filteredOptions.length === 0 ? (
              <div className="px-2.5 py-3 text-center text-[11px] text-muted">
                Tidak ada opsi yang cocok.
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const active = value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? "bg-surface-3 font-semibold text-ink"
                        : "text-ink-2 hover:bg-surface-2"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface KinraFilterBarProps {
  fields: FilterFieldConfig[];
  activeCount: number;
  onReset: () => void;
  onApply?: () => void;
}

export function KinraFilterBar({
  fields,
  activeCount,
  onReset,
  onApply,
}: KinraFilterBarProps) {
  return (
    <div className="card py-3.5 px-4">
      <div className="flex flex-wrap items-end gap-2.5">
        {fields.map((f) => (
          <SearchableSelect
            key={f.key}
            label={f.label}
            allLabel={f.allLabel || `Semua ${f.label}`}
            options={f.options}
            value={f.value}
            onChange={f.onChange}
          />
        ))}

        <div className="flex items-center gap-2 shrink-0">
          {onApply && (
            <button type="button" onClick={onApply} className="btn btn-primary btn-sm">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Terapkan</span>
            </button>
          )}
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={onReset}
            className="btn btn-secondary btn-sm disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset{activeCount > 0 ? ` (${activeCount})` : ""}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
