export const SVG_THEMES = {
  light: {
    bg: "#FFFFFF",
    canvas: "#F8FAFC",
    cardBg: "#FFFFFF",
    subCardBg: "#F8FAFC",
    border: "#E2E8F0",
    title: "#0F172A",
    text: "#1E293B",
    muted: "#64748B",
    track: "#E2E8F0",
    sep: "#FFFFFF",
    zeroBg: "#F1F5F9",
    zeroFg: "#64748B",
    headBg: "#0F172A",
    headFg: "#FFFFFF",
    green: "#16A34A",
    greenDark: "#15803D",
    greenSoftBg: "#DCFCE7",
    greenSoftFg: "#166534",
    blue: "#0284C7",
    blueSoftBg: "#EFF6FF",
    blueSoftFg: "#1D4ED8",
    orange: "#EA580C",
    orangeSoftBg: "#FEF3C7",
    orangeSoftFg: "#B45309",
    red: "#DC2626",
    redSoftBg: "#FEE2E2",
    redSoftFg: "#B91C1C",
    purple: "#7C3AED",
    indigo: "#6366F1",
    slate: "#64748B"
  },
  dark: {
    bg: "#0F141B",
    canvas: "#0B0F14",
    cardBg: "#161B22",
    subCardBg: "#1C232D",
    border: "#26303D",
    title: "#F8FAFC",
    text: "#E2E8F0",
    muted: "#94A3B8",
    track: "#26303D",
    sep: "#161B22",
    zeroBg: "#1F2937",
    zeroFg: "#94A3B8",
    headBg: "#1E293B",
    headFg: "#F8FAFC",
    green: "#22C55E",
    greenDark: "#15803D",
    greenSoftBg: "#052E16",
    greenSoftFg: "#86EFAC",
    blue: "#0EA5E9",
    blueSoftBg: "#0C2D48",
    blueSoftFg: "#7DD3FC",
    orange: "#F97316",
    orangeSoftBg: "#431407",
    orangeSoftFg: "#FDBA74",
    red: "#EF4444",
    redSoftBg: "#450A0A",
    redSoftFg: "#FCA5A5",
    purple: "#A78BFA",
    indigo: "#818CF8",
    slate: "#94A3B8"
  }
};

export const escXml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const fmtPct = (n) => `${String(Number(n ?? 0).toFixed(1)).replace(".", ",")} %`;
export const fmtNum = (n) => String(n ?? 0).replace(".", ",");
export const truncate = (s, max = 42) =>
  String(s ?? "").length > max ? `${String(s).slice(0, max - 1)}…` : String(s ?? "");

export function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: Number((cx + r * Math.cos(rad)).toFixed(2)),
    y: Number((cy + r * Math.sin(rad)).toFixed(2))
  };
}

export function donutArcPath(cx, cy, R, r, startDeg, endDeg) {
  const sweep = endDeg - startDeg;
  if (sweep <= 0.01) return "";
  if (sweep >= 359.9) {
    return `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R} L ${cx - 0.01} ${cy - r} A ${r} ${r} 0 1 0 ${cx} ${cy - r} Z`;
  }
  const large = sweep > 180 ? 1 : 0;
  const o1 = polar(cx, cy, R, startDeg);
  const o2 = polar(cx, cy, R, endDeg);
  const i2 = polar(cx, cy, r, endDeg);
  const i1 = polar(cx, cy, r, startDeg);
  return `M ${o1.x} ${o1.y} A ${R} ${R} 0 ${large} 1 ${o2.x} ${o2.y} L ${i2.x} ${i2.y} A ${r} ${r} 0 ${large} 0 ${i1.x} ${i1.y} Z`;
}
