"use client";

import { useState } from "react";

// Local logos in /public — highest priority.
const LOCAL_LOGOS: Record<string, string> = {
  bitso:    "/bitsologo.png",
  howdy:    "/howdylogo.png",
  wizeline: "/wizeline%20logo.png",
};

// Clearbit fallback for companies without a local logo.
const LOGO_DOMAINS: Record<string, string> = {
  kavak:    "kavak.com",
  backbase: "backbase.com",
  clip:     "clip.mx",
  konfio:   "konfio.mx",
  zillow:   "zillow.com",
  valcea:   "valcetalentsolutions.com",
};

const AVATAR_COLORS = [
  { bg: "rgba(110,231,183,0.12)", color: "rgb(110,231,183)" },
  { bg: "rgba(99,102,241,0.12)",  color: "rgb(165,168,255)" },
  { bg: "rgba(168,85,247,0.12)",  color: "rgb(216,180,254)" },
  { bg: "rgba(251,191,36,0.10)",  color: "rgb(251,191,36)"  },
  { bg: "rgba(251,113,133,0.10)", color: "rgb(251,113,133)" },
  { bg: "rgba(56,189,248,0.10)",  color: "rgb(56,189,248)"  },
];

interface Props {
  company: string;
  companySlug: string;
  size?: number;
}

export default function CompanyAvatar({ company, companySlug, size = 40 }: Props) {
  const localSrc = LOCAL_LOGOS[companySlug];
  const domain   = LOGO_DOMAINS[companySlug];
  const [imgFailed, setImgFailed] = useState(false);

  const { bg, color } = AVATAR_COLORS[company.charCodeAt(0) % AVATAR_COLORS.length];
  const radius = size >= 48 ? "1rem" : "0.75rem";
  const imgSrc = !imgFailed ? (localSrc ?? (domain ? `https://logo.clearbit.com/${domain}` : null)) : null;

  if (imgSrc) {
    return (
      <span
        className="flex shrink-0 items-center justify-center overflow-hidden"
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          background: "#e5e7eb",
          border: "none",
          flexShrink: 0,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={company}
          width={size}
          height={size}
          style={{ width: size * 0.72, height: size * 0.72, objectFit: "contain" }}
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className="flex shrink-0 items-center justify-center font-bold"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: bg,
        color,
        fontSize: size * 0.38,
        flexShrink: 0,
      }}
    >
      {company.charAt(0).toUpperCase()}
    </span>
  );
}
