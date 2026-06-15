import { NextRequest, NextResponse } from "next/server";
import { db, hasDb } from "@/lib/db";
import { fetchAllJobs } from "@/lib/scrapers";
import type { Job } from "@/lib/types";

export const dynamic = "force-dynamic";

async function getJobsFromDb(filters: {
  q: string;
  workType: string;
  source: string;
}): Promise<Job[]> {
  if (!db) return [];

  const conditions: string[] = ["is_active = true", "country_code IN ('MX', 'REMOTE')"];
  const values: unknown[] = [];

  if (filters.q) {
    values.push(`%${filters.q}%`);
    conditions.push(`(title ILIKE $${values.length} OR company ILIKE $${values.length})`);
  }
  if (filters.workType) {
    values.push(filters.workType);
    conditions.push(`work_type = $${values.length}`);
  }
  if (filters.source) {
    values.push(filters.source);
    conditions.push(`source = $${values.length}`);
  }

  const where = conditions.join(" AND ");
  const rows = await db.unsafe(
    `SELECT * FROM jobs WHERE ${where} ORDER BY posted_at DESC NULLS LAST, scraped_at DESC LIMIT 500`,
    values as string[]
  );

  return rows.map((r) => ({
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
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const q        = searchParams.get("q")?.toLowerCase() ?? "";
  const workType = searchParams.get("work_type") ?? "";
  const source   = searchParams.get("source") ?? "";

  let jobs: Job[];

  if (hasDb) {
    // Read from local Postgres
    try {
      jobs = await getJobsFromDb({ q, workType, source });
    } catch (err) {
      console.error("DB error, falling back to live scrape:", err);
      jobs = await fetchAllJobs();
    }
  } else {
    // No DB configured — scrape live (original behaviour)
    try {
      jobs = await fetchAllJobs();
    } catch {
      return NextResponse.json({ error: "Error al obtener empleos" }, { status: 500 });
    }

    // Client-side filters when scraping live
    if (q) {
      jobs = jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          j.tags.some((t) => t.includes(q))
      );
    }
    jobs = jobs.filter((j) => j.country_code === "MX" || j.country_code === "REMOTE");
    if (workType) jobs = jobs.filter((j) => j.work_type === workType);
    if (source)   jobs = jobs.filter((j) => j.source === source);

    jobs = jobs.sort((a, b) => {
      const da = a.posted_at ?? a.scraped_at;
      const db = b.posted_at ?? b.scraped_at;
      return new Date(db).getTime() - new Date(da).getTime();
    });
  }

  const sources: Record<string, number> = {};
  for (const j of jobs) sources[j.source] = (sources[j.source] ?? 0) + 1;

  return NextResponse.json({ jobs, total: jobs.length, sources });
}
