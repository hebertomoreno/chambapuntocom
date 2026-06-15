"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, Clock, ExternalLink } from "lucide-react";
import Header from "@/components/Header";
import WorkTypeBadge from "@/components/WorkTypeBadge";
import SourceBadge from "@/components/SourceBadge";
import CompanyAvatar from "@/components/CompanyAvatar";
import type { Job } from "@/lib/types";
import { parseDescription } from "@/lib/description";
import { getGlassdoor } from "@/lib/glassdoor";

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  if (days < 30) return `hace ${Math.floor(days / 7)} semanas`;
  return `hace ${Math.floor(days / 30)} meses`;
}


function Skeleton() {
  return (
    <div className="animate-pulse space-y-4 max-w-3xl mx-auto px-6 py-10">
      <div className="h-4 w-24 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
      <div className="h-8 w-2/3 rounded-lg"  style={{ background: "rgba(255,255,255,0.07)" }} />
      <div className="h-4 w-1/3 rounded-full" style={{ background: "rgba(255,255,255,0.07)" }} />
      <div className="mt-8 space-y-2">
        {[1,2,3,4,5].map(i => (
          <div key={i} className="h-3 rounded" style={{ background: "rgba(255,255,255,0.05)", width: `${70 + (i % 3) * 10}%` }} />
        ))}
      </div>
    </div>
  );
}

export default function JobDetailPage() {
  const params = useParams();
  const fingerprint = params.fingerprint as string;

  const [job, setJob]       = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/jobs/${fingerprint}`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        return r.json();
      })
      .then((data) => { if (data) setJob(data); })
      .finally(() => setLoading(false));
  }, [fingerprint]);

  const descHtml = job ? parseDescription(job.description, job.source) : "";
  const gd = job ? getGlassdoor(job.company_slug) : null;

  return (
    <div style={{ minHeight: "100vh", background: "#09090b" }}>
      <Header />

      <div className="max-w-3xl mx-auto px-6 py-8">
        {/* Back */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm mb-8 transition-colors"
          style={{ color: "rgba(255,255,255,0.40)" }}
          onMouseEnter={e => (e.currentTarget.style.color = "rgba(255,255,255,0.80)")}
          onMouseLeave={e => (e.currentTarget.style.color = "rgba(255,255,255,0.40)")}
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a empleos
        </Link>

        {loading && <Skeleton />}

        {notFound && (
          <div className="text-center py-24">
            <p className="text-4xl mb-3">🔍</p>
            <p style={{ color: "rgba(255,255,255,0.45)" }}>Empleo no encontrado.</p>
          </div>
        )}

        {job && (
          <>
            {/* Header card */}
            <div
              className="rounded-2xl p-6 mb-6"
              style={{
                background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 100%)",
                border: "1px solid rgba(255,255,255,0.10)",
              }}
            >
              <div className="flex items-start gap-4">
                <CompanyAvatar company={job.company} companySlug={job.company_slug} size={56} />

                <div className="flex-1 min-w-0">
                  <p className="text-sm mb-1" style={{ color: "rgba(255,255,255,0.45)" }}>
                    {job.company}
                  </p>
                  <h1 className="text-2xl font-bold text-white leading-tight">
                    {job.title}
                  </h1>

                  {/* Meta row */}
                  <div className="flex flex-wrap items-center gap-3 mt-3 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
                    {job.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.location}
                      </span>
                    )}
                    {job.posted_at && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        Publicado {relativeTime(job.posted_at)}
                      </span>
                    )}
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    <WorkTypeBadge type={job.work_type} />
                    {job.tags.slice(0, 3).map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs"
                        style={{
                          background: "rgba(255,255,255,0.06)",
                          color: "rgba(255,255,255,0.50)",
                          border: "1px solid rgba(255,255,255,0.08)",
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                    <SourceBadge source={job.source} />
                  </div>
                </div>
              </div>

              {/* Apply button */}
              <a
                href={job.apply_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition-all"
                style={{
                  background: "rgba(110,231,183,0.15)",
                  color: "rgb(110,231,183)",
                  border: "1px solid rgba(110,231,183,0.25)",
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(110,231,183,0.22)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(110,231,183,0.40)";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = "rgba(110,231,183,0.15)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(110,231,183,0.25)";
                }}
              >
                <ExternalLink className="h-4 w-4" />
                Aplicar a esta posición
              </a>
            </div>

            {/* Glassdoor */}
            {gd && (
              <a
                href={gd.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-2xl px-5 py-4 mb-6 transition-all"
                style={{
                  background: "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  textDecoration: "none",
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.15)";
                  (e.currentTarget as HTMLElement).style.background = "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.04) 100%)";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.08)";
                  (e.currentTarget as HTMLElement).style.background = "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)";
                }}
              >
                <div className="flex items-center gap-3">
                  {/* Glassdoor logo mark */}
                  <span
                    className="flex items-center justify-center rounded-lg text-xs font-bold"
                    style={{ width: 32, height: 32, background: "#0caa41", color: "#fff", flexShrink: 0 }}
                  >
                    G
                  </span>
                  <div>
                    <p className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.45)" }}>
                      Glassdoor · {gd.reviews} reseñas
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-sm font-bold text-white">{gd.rating.toFixed(1)}</span>
                      <span style={{ color: "#0caa41", fontSize: "0.8rem", letterSpacing: "0.05em" }}>
                        {"★".repeat(Math.floor(gd.rating))}
                        {gd.rating % 1 >= 0.25 && gd.rating % 1 < 0.75 ? "½" : ""}
                        {"☆".repeat(5 - Math.floor(gd.rating) - (gd.rating % 1 >= 0.25 && gd.rating % 1 < 0.75 ? 1 : 0))}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold" style={{ color: "#0caa41" }}>{gd.recommend}%</p>
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>lo recomiendan</p>
                </div>
              </a>
            )}

            {/* Description */}
            {descHtml && (
              <div
                className="rounded-2xl p-6"
                style={{
                  background: "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)",
                  border: "1px solid rgba(255,255,255,0.08)",
                }}
              >
                <h2 className="text-sm font-semibold mb-4" style={{ color: "rgba(255,255,255,0.40)" }}>
                  DESCRIPCIÓN DEL PUESTO
                </h2>
                <div
                  className="job-description"
                  dangerouslySetInnerHTML={{ __html: descHtml }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
