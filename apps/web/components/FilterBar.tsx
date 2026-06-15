"use client";

import { Search } from "lucide-react";
import type { Filters, SortOrder } from "@/lib/types";

interface Props {
  filters: Filters;
  total: number;
  sources: Record<string, number>;
  onChange: (f: Filters) => void;
}

const WORK_TYPES = [
  { value: "",       label: "Todos" },
  { value: "remote", label: "Remoto" },
  { value: "hybrid", label: "Híbrido" },
  { value: "onsite", label: "Presencial" },
];

export default function FilterBar({ filters, total, sources, onChange }: Props) {
  return (
    <div
      className="z-10 py-3"
      style={{
        background: "rgba(9,9,11,0.80)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
            style={{ color: "rgba(255,255,255,0.30)" }}
          />
          <input
            type="text"
            placeholder="Buscar por cargo, empresa o skill…"
            value={filters.q}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            className="w-full rounded-xl py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/30 outline-none transition-all"
            style={{
              background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.10)",
            }}
            onFocus={e => {
              e.currentTarget.style.borderColor = "rgba(110,231,183,0.40)";
              e.currentTarget.style.background = "rgba(255,255,255,0.07)";
            }}
            onBlur={e => {
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.10)";
              e.currentTarget.style.background = "rgba(255,255,255,0.05)";
            }}
          />
        </div>

        {/* Work type pills */}
        <div className="flex items-center gap-1.5 shrink-0">
          {WORK_TYPES.map((wt) => {
            const active = filters.work_type === wt.value;
            return (
              <button
                key={wt.value}
                onClick={() => onChange({ ...filters, work_type: wt.value as Filters["work_type"] })}
                className="rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150"
                style={
                  active
                    ? {
                        background: "rgba(110,231,183,0.15)",
                        color: "rgb(110,231,183)",
                        border: "1px solid rgba(110,231,183,0.30)",
                      }
                    : {
                        background: "rgba(255,255,255,0.05)",
                        color: "rgba(255,255,255,0.55)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }
                }
              >
                {wt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary + sort */}
      <div
        className="max-w-5xl mx-auto px-6 mt-2 flex items-center justify-between gap-2 text-xs"
        style={{ color: "rgba(255,255,255,0.30)" }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span>
            <strong className="text-white/70">{total}</strong>{" "}
            {total === 1 ? "empleo" : "empleos"}
          </span>
          {Object.entries(sources).map(([src, count]) => (
            <span key={src} className="flex items-center gap-1">
              <span style={{ color: "rgba(255,255,255,0.15)" }}>·</span>
              {src}: {count}
            </span>
          ))}
        </div>

        <select
          value={filters.sort}
          onChange={e => onChange({ ...filters, sort: e.target.value as SortOrder })}
          className="rounded-lg px-2 py-1 text-xs outline-none cursor-pointer"
          style={{
            background: "rgba(255,255,255,0.05)",
            border: "1px solid rgba(255,255,255,0.10)",
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <option value="recent">Más recientes</option>
          <option value="oldest">Más antiguos</option>
          <option value="title">Nombre A–Z</option>
          <option value="company">Empresa A–Z</option>
        </select>
      </div>
    </div>
  );
}
