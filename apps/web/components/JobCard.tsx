"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Job } from "@/lib/types";
import WorkTypeBadge from "./WorkTypeBadge";
import CompanyAvatar from "./CompanyAvatar";

function relativeTime(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 7)  return `hace ${days} días`;
  const weeks = Math.floor(days / 7);
  if (days < 30) return `hace ${weeks} ${weeks === 1 ? "semana" : "semanas"}`;
  const months = Math.floor(days / 30);
  return `hace ${months} ${months === 1 ? "mes" : "meses"}`;
}

export default function JobCard({ job }: { job: Job }) {
  const postedLabel = relativeTime(job.posted_at ?? job.scraped_at);

  return (
    <article
      className="group glass flex flex-col rounded-2xl p-4 transition-all duration-200"
      style={{ minHeight: 180 }}
    >
      {/* Top: logo + company + date */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <CompanyAvatar company={job.company} companySlug={job.company_slug} size={32} />
          <span
            className="truncate text-xs font-medium"
            style={{ color: "rgba(255,255,255,0.45)" }}
          >
            {job.company}
          </span>
        </div>
        {postedLabel && (
          <span className="shrink-0 text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>
            {postedLabel}
          </span>
        )}
      </div>

      {/* Title */}
      <Link href={`/jobs/${job.fingerprint}`} className="flex-1">
        <h2
          className="text-sm font-semibold text-white leading-snug line-clamp-3 transition-colors group-hover:text-[rgb(110,231,183)]"
        >
          {job.title}
        </h2>
      </Link>

      {/* Bottom: location + badge + apply */}
      <div className="mt-3 flex flex-col gap-2">
        {job.location && (
          <span
            className="flex items-center gap-1 text-xs truncate"
            style={{ color: "rgba(255,255,255,0.30)" }}
          >
            <MapPin className="h-3 w-3 shrink-0" />
            {job.location}
          </span>
        )}
        <div className="flex items-center justify-between gap-2">
          <WorkTypeBadge type={job.work_type} />
          <a
            href={job.apply_url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150"
            style={{
              background: "rgba(110,231,183,0.10)",
              color: "rgb(110,231,183)",
              border: "1px solid rgba(110,231,183,0.18)",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = "rgba(110,231,183,0.20)";
              (e.currentTarget as HTMLElement).style.borderColor = "rgba(110,231,183,0.35)";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = "rgba(110,231,183,0.10)";
              (e.currentTarget as HTMLElement).style.borderColor = "rgba(110,231,183,0.18)";
            }}
          >
            Aplicar →
          </a>
        </div>
      </div>
    </article>
  );
}
