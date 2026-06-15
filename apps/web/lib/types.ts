export type WorkType = "remote" | "hybrid" | "onsite";

export interface Job {
  external_id: string;
  fingerprint: string;
  title: string;
  company: string;
  company_slug: string;
  location: string;
  country_code: string;
  work_type: WorkType;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
  description: string;
  tags: string[];
  source: string;
  source_url: string;
  apply_url: string;
  posted_at: string | null;
  scraped_at: string;
  is_active: boolean;
}

export interface JobsResponse {
  jobs: Job[];
  total: number;
  sources: Record<string, number>;
}

export type SortOrder = "recent" | "oldest" | "title" | "company";

export interface Filters {
  q: string;
  work_type: WorkType | "";
  source: string;
  sort: SortOrder;
}
