const LABELS: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever:      "Lever",
  ashby:      "Ashby",
  howdy:      "Howdy",
  wizeline:   "Wizeline",
  workday:    "Workday",
  linkedin:   "LinkedIn",
};

export default function SourceBadge({ source }: { source: string }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium"
      style={{
        background: "rgba(255,255,255,0.06)",
        color: "rgba(255,255,255,0.40)",
        border: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      {LABELS[source] ?? source}
    </span>
  );
}
