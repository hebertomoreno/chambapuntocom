// Static Glassdoor ratings — last updated 2026-06-14.
// No public API exists (shut down 2018); update manually per company.
// Key: company_slug (matches Job.company_slug in the DB).

export interface GlassdoorEntry {
  rating: number;      // out of 5.0
  reviews: number;
  recommend: number;   // percentage 0–100
  url: string;
}

const DATA: Record<string, GlassdoorEntry> = {
  bitso: {
    rating: 3.8,
    reviews: 97,
    recommend: 67,
    url: "https://www.glassdoor.com/Reviews/Bitso-Reviews-E1710750.htm",
  },
  wizeline: {
    rating: 3.9,
    reviews: 667,
    recommend: 77,
    url: "https://www.glassdoor.com/Reviews/Wizeline-Reviews-E868055.htm",
  },
  howdy: {
    rating: 4.8,
    reviews: 49,
    recommend: 98,
    url: "https://www.glassdoor.com/Reviews/Howdy-Reviews-E4014563.htm",
  },
  kavak: {
    rating: 3.5,
    reviews: 81,
    recommend: 60,
    url: "https://www.glassdoor.com/Reviews/Kavak-Reviews-E2833457.htm",
  },
  backbase: {
    rating: 3.4,
    reviews: 610,
    recommend: 66,
    url: "https://www.glassdoor.com/Reviews/Backbase-Reviews-E117266.htm",
  },
  clip: {
    rating: 4.0,
    reviews: 98,
    recommend: 76,
    url: "https://www.glassdoor.com/Reviews/Clip-Reviews-E1052303.htm",
  },
  zillow: {
    rating: 3.9,
    reviews: 3200,
    recommend: 73,
    url: "https://www.glassdoor.com/Reviews/Zillow-Reviews-E40802.htm",
  },
  konfio: {
    rating: 3.5,
    reviews: 25,
    recommend: 62,
    url: "https://www.glassdoor.com/Reviews/Konf%C3%ADo-Reviews-E2129937.htm",
  },
};

export function getGlassdoor(companySlug: string): GlassdoorEntry | null {
  return DATA[companySlug] ?? null;
}

/** Render rating as filled/half/empty star string — purely cosmetic */
export function starsLabel(rating: number): string {
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.25 && rating - full < 0.75 ? 1 : 0;
  const empty = 5 - full - half;
  return "★".repeat(full) + (half ? "½" : "") + "☆".repeat(empty);
}
