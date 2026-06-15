export default function Header() {
  return (
    <header
      className="sticky top-0 z-20"
      style={{
        background: "rgba(9,9,11,0.80)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5 select-none group">
          <span className="flex h-5 w-1 rounded-full overflow-hidden flex-col gap-px">
            <span className="flex-1" style={{ background: "#006847" }} />
            <span className="flex-1 bg-white/20" />
            <span className="flex-1" style={{ background: "#CE1126" }} />
          </span>
          <span className="text-[1.15rem] font-bold tracking-tight">
            <span style={{ color: "rgb(110,231,183)" }}>Cha</span>
            <span style={{ color: "#ffffff" }}>mba</span>
            <span style={{ color: "#CE1126" }}>.com</span>
          </span>
        </a>
        <p className="text-xs hidden sm:block" style={{ color: "rgba(255,255,255,0.35)" }}>
          empleos remotos e híbridos en México
        </p>
      </div>
    </header>
  );
}
