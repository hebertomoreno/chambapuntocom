import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fetchAllJobs } from "@/lib/scrapers";
import type { Job } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { fingerprint: string } }
) {
  const { fingerprint } = params;

  // Try DB first
  if (db) {
    try {
      const rows = await db`
        SELECT * FROM jobs WHERE fingerprint = ${fingerprint} LIMIT 1
      `;
      if (rows.length > 0) {
        const r = rows[0];
        const job: Job = {
          external_id:  r.external_id,
          fingerprint:  r.fingerprint,
          title:        r.title,
          company:      r.company,
          company_slug: r.company_slug,
          location:     r.location ?? "",
          country_code: r.country_code ?? "",
          work_type:    r.work_type,
          salary_min:   r.salary_min ?? null,
          salary_max:   r.salary_max ?? null,
          currency:     r.currency ?? null,
          description:  r.description ?? "",
          tags:         r.tags ?? [],
          source:       r.source,
          source_url:   r.source_url,
          apply_url:    r.apply_url ?? r.source_url,
          posted_at:    r.posted_at?.toISOString() ?? null,
          scraped_at:   r.scraped_at.toISOString(),
          is_active:    r.is_active,
        };
        return NextResponse.json(job);
      }
    } catch (err) {
      console.error("DB error:", err);
    }
  }

  // Fallback: search live-scraped jobs
  const all = await fetchAllJobs();
  const job = all.find((j) => j.fingerprint === fingerprint);
  if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(job);
}
