import type { WorkType } from "@/lib/types";

const LABELS: Record<WorkType, string> = {
  remote:  "Remoto",
  hybrid:  "Híbrido",
  onsite:  "Presencial",
};

const STYLES: Record<WorkType, { bg: string; color: string }> = {
  remote:  { bg: "rgba(110,231,183,0.10)", color: "rgb(110,231,183)" },
  hybrid:  { bg: "rgba(99,102,241,0.12)",  color: "rgb(165,168,255)" },
  onsite:  { bg: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.50)" },
};

export default function WorkTypeBadge({ type }: { type: WorkType }) {
  const s = STYLES[type];
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.color}22`,
      }}
    >
      {LABELS[type]}
    </span>
  );
}
