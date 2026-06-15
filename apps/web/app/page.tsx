"use client";

import { useEffect, useState } from "react";
import Header from "@/components/Header";
import FilterBar from "@/components/FilterBar";
import JobCard from "@/components/JobCard";
import type { Job, Filters, JobsResponse } from "@/lib/types";

const DEFAULT_FILTERS: Filters = { q: "", work_type: "", source: "", sort: "recent" };

function Hero() {
  return (
    <div
      className="relative py-16 px-6 overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(110,231,183,0.07) 0%, transparent 70%)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="max-w-5xl mx-auto relative z-10">
        <h1
          className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ fontWeight: 800, letterSpacing: "-0.02em" }}
        >
          Encuentra tu{" "}
          <span style={{ color: "rgb(110,231,183)" }}>chamba</span>
          <span style={{ color: "rgb(255, 255, 255)", fontSize: "0.5em" }}>...(punto com)</span>
        </h1>
        <p className="mt-3 text-base max-w-lg" style={{ color: "rgba(255,255,255,0.45)", fontWeight: 380 }}>
          Empleos remotos e híbridos de la industria TI en México — sin spam, sin duplicados,
          actualizados cada hora.
        </p>
      </div>
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl animate-pulse"
          style={{
            minHeight: 180,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        />
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-28 text-center">
      <p className="text-3xl mb-3">🔍</p>
      <p className="text-sm font-medium" style={{ color: "rgba(255,255,255,0.45)" }}>
        Sin resultados — intenta con otra búsqueda o cambia los filtros.
      </p>
    </div>
  );
}

export default function HomePage() {
  const [allJobs, setAllJobs]   = useState<Job[]>([]);
  const [sources, setSources]   = useState<Record<string, number>>({});
  const [filters, setFilters]   = useState<Filters>(DEFAULT_FILTERS);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => r.ok ? r.json() : Promise.reject(r.statusText))
      .then((d: JobsResponse) => { setAllJobs(d.jobs); setSources(d.sources); })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = allJobs
    .filter((job) => {
      const q = filters.q.toLowerCase();
      const matchesQ =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.tags.some((t) => t.toLowerCase().includes(q));
      const matchesType = !filters.work_type || job.work_type === filters.work_type;
      return matchesQ && matchesType;
    })
    .sort((a, b) => {
      switch (filters.sort) {
        case "oldest":
          return (new Date(a.posted_at ?? a.scraped_at).getTime()) -
                 (new Date(b.posted_at ?? b.scraped_at).getTime());
        case "title":
          return a.title.localeCompare(b.title, "es", { sensitivity: "base" });
        case "company":
          return a.company.localeCompare(b.company, "es", { sensitivity: "base" });
        case "recent":
        default:
          return (new Date(b.posted_at ?? b.scraped_at).getTime()) -
                 (new Date(a.posted_at ?? a.scraped_at).getTime());
      }
    });

  const filteredSources = filtered.reduce<Record<string, number>>((acc, j) => {
    acc[j.source] = (acc[j.source] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div style={{ minHeight: "100vh", background: "#09090b" }}>
      <Header />
      <Hero />
      <FilterBar
        filters={filters}
        total={filtered.length}
        sources={filteredSources}
        onChange={setFilters}
      />

      <main className="max-w-5xl mx-auto px-6 py-6">
        {error && (
          <div
            className="rounded-xl p-4 text-sm mb-6"
            style={{
              background: "rgba(251,113,133,0.08)",
              border: "1px solid rgba(251,113,133,0.20)",
              color: "rgb(251,113,133)",
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <LoadingGrid />
        ) : filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((job) => (
              <JobCard key={job.fingerprint} job={job} />
            ))}
          </div>
        )}
      </main>

      <footer
        className="max-w-5xl mx-auto px-6 py-6 text-xs"
        style={{
          color: "rgba(255,255,255,0.20)",
          borderTop: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        Chamba.com — Datos de Greenhouse, Lever, Howdy y más. Actualizado cada hora.
      </footer>
    </div>
  );
}
