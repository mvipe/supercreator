/**
 * SuperCreators logo lockup: app icon + wordmark ("Super" navy, "Creators" blue).
 * light = white "Super" for dark/purple backgrounds.
 */
export default function BrandLogo({ size = 32, light = false, text = true, className = "", textClass = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img src={size > 64 ? "/logo-icon-192.png" : "/logo-icon-64.png"} alt="SuperCreators" width={size} height={size} draggable={false}
        className="shrink-0 select-none" style={{ width: size, height: size, borderRadius: size * 0.225, boxShadow: light ? "0 0 0 1.5px rgba(255,255,255,0.35)" : "none" }} />
      {text && (
        <span className={`font-extrabold tracking-[-0.03em] ${textClass}`} style={{ fontSize: Math.round(size * 0.66) }}>
          <span style={{ color: light ? "#FFFFFF" : "#050E2C" }}>Super</span><span style={{ color: light ? "#7FC4FF" : "#0A8BFF" }}>Creators</span>
        </span>
      )}
    </span>
  );
}
