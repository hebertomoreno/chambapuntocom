/**
 * Lightweight TypeScript version of the Python scrapers used directly
 * in the Next.js API route. Mirrors the same normalization logic.
 */

import type { Job, WorkType } from "./types";
import crypto from "crypto";

const MEXICO_KEYWORDS = [
  "mexico", "méxico", "mx", "cdmx", "guadalajara",
  "monterrey", "jalisco", "nuevo leon", "nuevo león",
];
const LATAM_KEYWORDS = ["latam", "latin america", "cst", "mst", "remote"];

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fingerprint(companySlug: string, title: string): string {
  const raw = `${companySlug}:${normalizeTitle(title)}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function qualifiesMexico(location: string, extraText = ""): boolean {
  const loc = location.toLowerCase();
  if (MEXICO_KEYWORDS.some((k) => loc.includes(k))) return true;
  if (loc.includes("remote")) {
    const text = extraText.toLowerCase();
    return [...LATAM_KEYWORDS, ...MEXICO_KEYWORDS].some((k) => text.includes(k));
  }
  return false;
}

function inferCountryCode(location: string): string {
  const loc = location.toLowerCase();
  if (MEXICO_KEYWORDS.some((k) => loc.includes(k))) return "MX";
  if (loc.includes("remote")) return "REMOTE";
  return "UNKNOWN";
}

function parseWorkType(location: string, extra = ""): WorkType {
  const s = (location + " " + extra).toLowerCase();
  if (s.includes("hybrid")) return "hybrid";
  if (s.includes("remote")) return "remote";
  return "onsite";
}

// ─── Greenhouse ─────────────────────────────────────────────────────────────

const GH_COMPANIES = ["bitso", "backbase", "kavak", "clip", "konfio", "wizeline"];

async function fetchGreenhouse(): Promise<Job[]> {
  const now = new Date().toISOString();
  const jobs: Job[] = [];

  await Promise.allSettled(
    GH_COMPANIES.map(async (company) => {
      const url = `https://boards-api.greenhouse.io/v1/boards/${company}/jobs?content=true`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) return;
      const data = await res.json();
      for (const raw of data.jobs ?? []) {
        const location: string = raw.location?.name ?? "";
        const description: string = raw.content ?? "";
        if (!qualifiesMexico(location, description)) continue;
        const companySlug = slugify(company);
        jobs.push({
          external_id: String(raw.id),
          fingerprint: fingerprint(companySlug, raw.title ?? ""),
          title: raw.title ?? "",
          company: raw.departments?.[0]?.name ? company : (company.charAt(0).toUpperCase() + company.slice(1)),
          company_slug: companySlug,
          location,
          country_code: inferCountryCode(location),
          work_type: parseWorkType(location, description),
          salary_min: null,
          salary_max: null,
          currency: null,
          description,
          tags: [
            ...(raw.departments ?? []).map((d: { name: string }) => d.name.toLowerCase()),
            ...(raw.offices ?? []).map((o: { name: string }) => o.name.toLowerCase()),
          ],
          source: "greenhouse",
          source_url: raw.absolute_url ?? "",
          apply_url: raw.absolute_url ?? "",
          posted_at: raw.updated_at ?? null,
          scraped_at: now,
          is_active: true,
        });
      }
    })
  );

  return jobs;
}

// ─── Lever ──────────────────────────────────────────────────────────────────

const LEVER_COMPANIES = ["kavak", "clip", "bitso", "konfio"];

async function fetchLever(): Promise<Job[]> {
  const now = new Date().toISOString();
  const jobs: Job[] = [];

  await Promise.allSettled(
    LEVER_COMPANIES.map(async (company) => {
      const url = `https://api.lever.co/v0/postings/${company}?mode=json`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) return;
      const raw_jobs: Record<string, unknown>[] = await res.json();
      for (const raw of raw_jobs) {
        const categories = (raw.categories ?? {}) as Record<string, string>;
        const location: string = categories.location ?? "";
        const commitment: string = categories.commitment ?? "";
        const text: string = (raw.text as string) ?? "";
        if (!qualifiesMexico(location, text + commitment)) continue;
        const companySlug = slugify(company);
        const lists = (raw.lists as { text: string; content: string }[]) ?? [];
        const description = lists
          .map((l) => `<h3>${l.text}</h3>${l.content}`)
          .join("\n");
        const hostedUrl = (raw.hostedUrl as string) ?? "";
        const applyUrl = (raw.applyUrl as string) ?? hostedUrl;
        const createdAt = raw.createdAt as number | undefined;
        jobs.push({
          external_id: (raw.id as string) ?? "",
          fingerprint: fingerprint(companySlug, text),
          title: text,
          company: company.charAt(0).toUpperCase() + company.slice(1),
          company_slug: companySlug,
          location,
          country_code: inferCountryCode(location),
          work_type: parseWorkType(location, commitment),
          salary_min: null,
          salary_max: null,
          currency: null,
          description,
          tags: [categories.team?.toLowerCase()].filter(Boolean) as string[],
          source: "lever",
          source_url: hostedUrl,
          apply_url: applyUrl,
          posted_at: createdAt ? new Date(createdAt).toISOString() : null,
          scraped_at: now,
          is_active: true,
        });
      }
    })
  );

  return jobs;
}

// ─── Ashby ──────────────────────────────────────────────────────────────────

const ASHBY_COMPANIES = ["kavak", "clip", "bitso", "konfio", "backbase"];

async function fetchAshby(): Promise<Job[]> {
  const now = new Date().toISOString();
  const jobs: Job[] = [];

  await Promise.allSettled(
    ASHBY_COMPANIES.map(async (company) => {
      const url = `https://api.ashbyhq.com/posting-api/job-board/${company}`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) return;
      const data = await res.json();
      for (const raw of data.jobs ?? []) {
        const location: string = raw.location ?? "";
        const description: string = raw.descriptionHtml ?? "";
        const employment: string = raw.employmentType ?? "";
        if (!qualifiesMexico(location, description + employment)) continue;
        const companySlug = slugify(company);
        jobs.push({
          external_id: raw.id ?? "",
          fingerprint: fingerprint(companySlug, raw.title ?? ""),
          title: raw.title ?? "",
          company: company.charAt(0).toUpperCase() + company.slice(1),
          company_slug: companySlug,
          location,
          country_code: inferCountryCode(location),
          work_type: parseWorkType(location, employment),
          salary_min: null,
          salary_max: null,
          currency: null,
          description,
          tags: [raw.department?.toLowerCase()].filter(Boolean) as string[],
          source: "ashby",
          source_url: raw.jobUrl ?? "",
          apply_url: raw.applyUrl ?? raw.jobUrl ?? "",
          posted_at: raw.publishedAt ?? null,
          scraped_at: now,
          is_active: true,
        });
      }
    })
  );

  return jobs;
}

// ─── Howdy ──────────────────────────────────────────────────────────────────

const HOWDY_BASE = "https://www.howdylatam.com";
const _SF_ID = /([a-z0-9]{18})$/i;
const _NON_MEXICO = /\b(buenos\s*aires|argentina|\bAR\b|bogot[aá]|colombia|lima|peru|santiago|chile)\b/i;
const _MEXICO_RE = /\b(mexico|méxico|cdmx|guadalajara|monterrey|jalisco|\bMX\b)\b/i;

function parseHowdyWorkType(meta: string): WorkType {
  const m = meta.toLowerCase();
  if (m.includes("hybrid")) return "hybrid";
  if (m.includes("remote")) return "remote";
  return "onsite";
}

function parseHowdyLocation(title: string, workType: WorkType): [string, string] {
  const parens = title.match(/\(([^)]+)\)/);
  if (parens) {
    const loc = parens[1].trim();
    if (_MEXICO_RE.test(loc)) return [loc, "MX"];
    if (_NON_MEXICO.test(loc)) return [loc, "UNKNOWN"];
  }
  if (workType === "remote") return ["Remote — LATAM", "REMOTE"];
  return ["", "UNKNOWN"];
}

function howdyQualifies(title: string, workType: WorkType, location: string): boolean {
  const combined = `${title} ${location}`;
  if (_NON_MEXICO.test(combined)) return false;
  if (_MEXICO_RE.test(combined)) return true;
  return workType === "remote";
}

async function fetchHowdy(): Promise<Job[]> {
  const now = new Date().toISOString();
  const jobs: Job[] = [];

  // 1. Fetch the list page
  const listRes = await fetch(HOWDY_BASE + "/careers", {
    next: { revalidate: 3600 },
    headers: { "User-Agent": "chambapuntocom-bot/0.1" },
  });
  if (!listRes.ok) return [];
  const listHtml = await listRes.text();

  // 2. Extract unique job slugs
  const slugMatches = Array.from(listHtml.matchAll(/href="(\/careers\/[a-z0-9][^"?#]+)"/g));
  const slugs = Array.from(new Set(
    slugMatches
      .map(m => m[1].replace("/careers/", ""))
      .filter(s => s !== "" && s !== "careers")
  ));

  // 3. Fetch all detail pages with capped concurrency (5 at a time)
  const BATCH = 5;
  for (let i = 0; i < slugs.length; i += BATCH) {
    const batch = slugs.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map(slug =>
        fetch(`${HOWDY_BASE}/careers/${slug}`, {
          next: { revalidate: 3600 },
          headers: { "User-Agent": "chambapuntocom-bot/0.1" },
        }).then(r => r.ok ? r.text() : null).then(html => html ? { slug, html } : null)
      )
    );

    for (const result of results) {
      if (result.status !== "fulfilled" || !result.value) continue;
      const { slug, html } = result.value;

      // Parse title from H1
      const h1 = html.match(/<h1[^>]*>(.*?)<\/h1>/is)?.[1]
        ?.replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .trim();
      if (!h1) continue;

      // Parse meta description for work type / seniority
      const meta = html.match(/<meta name="description" content="([^"]+)"/i)?.[1] ?? "";
      const workType = parseHowdyWorkType(meta);
      const [location, countryCode] = parseHowdyLocation(h1, workType);

      if (!howdyQualifies(h1, workType, location)) continue;

      const senMatch = meta.match(/\b(junior|mid level|senior|staff|lead|principal)\b/i);
      const seniority = senMatch?.[1]?.toLowerCase() ?? null;

      const sfId = _SF_ID.exec(slug)?.[1] ?? slug;
      const jobUrl = `${HOWDY_BASE}/careers/${slug}`;

      jobs.push({
        external_id: sfId,
        fingerprint: fingerprint("howdy", h1),
        title: h1,
        company: "Howdy",
        company_slug: "howdy",
        location,
        country_code: countryCode,
        work_type: workType,
        salary_min: null,
        salary_max: null,
        currency: null,
        description: meta,
        tags: seniority ? [seniority] : [],
        source: "howdy",
        source_url: jobUrl,
        apply_url: jobUrl,
        posted_at: null,
        scraped_at: now,
        is_active: true,
      });
    }
  }

  return jobs;
}

// ─── Workday ─────────────────────────────────────────────────────────────────

const WORKDAY_BOARDS = [
  {
    company:      "Zillow",
    company_slug: "zillow",
    tenant:       "zillow",
    instance:     "wd5",
    board:        "Zillow_Group_External",
  },
];

function parseWorkdayDate(text: string): string | null {
  const lo = text.toLowerCase();
  const now = Date.now();
  if (lo.includes("today")) return new Date(now).toISOString();
  const days = lo.match(/(\d+)\+?\s+day/)?.[1];
  if (days) return new Date(now - Number(days) * 86_400_000).toISOString();
  const months = lo.match(/(\d+)\+?\s+month/)?.[1];
  if (months) return new Date(now - Number(months) * 30 * 86_400_000).toISOString();
  return null;
}

async function fetchWorkday(): Promise<Job[]> {
  const now = new Date().toISOString();
  const jobs: Job[] = [];

  for (const cfg of WORKDAY_BOARDS) {
    try {
      const base     = `https://${cfg.tenant}.${cfg.instance}.myworkdayjobs.com`;
      const apiBase  = `${base}/wday/cxs/${cfg.tenant}/${cfg.board}`;

      // Fetch the board page to get a CSRF cookie.
      const initRes = await fetch(`${base}/${cfg.board}`, { cache: "no-store" });
      const rawCookie = initRes.headers.get("set-cookie") ?? "";
      const csrf = rawCookie.match(/CALYPSO_CSRF_TOKEN=([^;,\s]+)/)?.[1] ?? "";
      const headers: Record<string, string> = {
        "Content-Type":          "application/json",
        "Accept":                "application/json",
        "X-Calypso-CSRF-Token":  csrf,
        ...(csrf ? { Cookie: `CALYPSO_CSRF_TOKEN=${csrf}` } : {}),
      };

      // Paginate.
      let offset = 0;
      const limit = 20;
      const postings: Record<string, unknown>[] = [];
      while (true) {
        const res = await fetch(`${apiBase}/jobs`, {
          method:  "POST",
          headers,
          body:    JSON.stringify({ appliedFacets: {}, limit, offset, searchText: "" }),
          next:    { revalidate: 3600 },
        });
        if (!res.ok) break;
        const data = await res.json();
        const batch: Record<string, unknown>[] = data.jobPostings ?? [];
        postings.push(...batch);
        offset += limit;
        if (offset >= (data.total ?? 0) || !batch.length) break;
      }

      for (const p of postings) {
        const loc = (p.locationsText as string) ?? "";
        const lo  = loc.toLowerCase();
        if (!MEXICO_KEYWORDS.some(k => lo.includes(k))) continue;

        const extPath = (p.externalPath as string) ?? "";
        const jobUrl  = `${base}${extPath}`;
        const workType = parseWorkType(loc);

        jobs.push({
          external_id:  (p.jobReqId as string) || extPath,
          fingerprint:  fingerprint(cfg.company_slug, (p.title as string) ?? ""),
          title:        (p.title as string) ?? "",
          company:      cfg.company,
          company_slug: cfg.company_slug,
          location:     loc,
          country_code: inferCountryCode(loc),
          work_type:    workType,
          salary_min:   null,
          salary_max:   null,
          currency:     null,
          description:  ((p.bulletFields as string[]) ?? []).join("\n"),
          tags:         [],
          source:       "workday",
          source_url:   jobUrl,
          apply_url:    jobUrl,
          posted_at:    parseWorkdayDate((p.postedOn as string) ?? ""),
          scraped_at:   now,
          is_active:    true,
        });
      }
    } catch {
      // log silently — return partial results
    }
  }

  return jobs;
}

// ─── Teamtailor ──────────────────────────────────────────────────────────────

const TEAMTAILOR_BOARDS = [
  { company: "Valcea", company_slug: "valcea", base_url: "https://valcetalentsolutions.na.teamtailor.com" },
];

function ttWorkType(title: string, html: string): WorkType {
  const s = (title + " " + html).toLowerCase();
  if (s.includes("hybrid") || s.includes("híbrido")) return "hybrid";
  if (s.includes("remote") || s.includes("remoto"))  return "remote";
  return "onsite";
}

function ttLocationText(locs: { address: { addressLocality?: string; addressRegion?: string } }[]): string {
  const parts = Array.from(new Set(
    locs.map(l => l.address?.addressLocality || l.address?.addressRegion || "").filter(Boolean)
  ));
  return parts.join(", ") || "Mexico";
}

async function fetchTeamtailor(): Promise<Job[]> {
  const jobs: Job[] = [];

  for (const cfg of TEAMTAILOR_BOARDS) {
    let url: string | null = `${cfg.base_url}/jobs.json?per_page=100`;
    while (url) {
      try {
        const res: Response = await fetch(url, { next: { revalidate: 3600 } });
        if (!res.ok) break;
        const data: Record<string, unknown> = await res.json();

        for (const item of (data.items as Record<string, unknown>[]) ?? []) {
          const jp = (item._jobposting ?? {}) as Record<string, unknown>;
          const rawLoc = jp.jobLocation;
          let locs: { address: Record<string, string> }[] = Array.isArray(rawLoc) ? rawLoc : rawLoc ? [rawLoc as { address: Record<string, string> }] : [];
          const mxLocs = locs.filter(l => l.address?.addressCountry === "MX");
          if (!mxLocs.length) continue;

          const title    = (item.title as string) ?? "";
          const html     = (item.content_html as string) ?? "";
          const jobUrl   = (item.url as string) ?? "";
          const dateStr  = (item.date_published as string) ?? null;

          jobs.push({
            external_id:  String(item.id ?? jobUrl),
            fingerprint:  fingerprint(cfg.company_slug, title),
            title,
            company:      cfg.company,
            company_slug: cfg.company_slug,
            location:     ttLocationText(mxLocs),
            country_code: "MX",
            work_type:    ttWorkType(title, html),
            salary_min:   null,
            salary_max:   null,
            currency:     null,
            description:  html,
            tags:         [],
            source:       "teamtailor",
            source_url:   jobUrl,
            apply_url:    jobUrl,
            posted_at:    dateStr,
            scraped_at:   new Date().toISOString(),
            is_active:    true,
          });
        }

        url = (data.next_url as string) ?? null;
      } catch {
        break;
      }
    }
  }

  return jobs;
}

// ─── Aggregate ──────────────────────────────────────────────────────────────

export async function fetchAllJobs(): Promise<Job[]> {
  const [gh, lever, ashby, howdy, workday, teamtailor] = await Promise.allSettled([
    fetchGreenhouse(),
    fetchLever(),
    fetchAshby(),
    fetchHowdy(),
    fetchWorkday(),
    fetchTeamtailor(),
  ]);

  const all: Job[] = [
    ...(gh.status      === "fulfilled" ? gh.value      : []),
    ...(lever.status   === "fulfilled" ? lever.value   : []),
    ...(ashby.status   === "fulfilled" ? ashby.value   : []),
    ...(howdy.status   === "fulfilled" ? howdy.value   : []),
    ...(workday.status     === "fulfilled" ? workday.value     : []),
    ...(teamtailor.status  === "fulfilled" ? teamtailor.value  : []),
  ];

  // Dedup by fingerprint, keep first seen
  const seen = new Set<string>();
  return all.filter((j) => {
    if (seen.has(j.fingerprint)) return false;
    seen.add(j.fingerprint);
    return true;
  });
}
