export type ReviewScoreTone = "danger" | "amber" | "primary" | "success";

export function normalizeReviewScore(score: number) {
  return Math.max(0, Math.min(10, Math.round(score * 10) / 10));
}

export function getReviewScoreBand(score: number): {
  title: string;
  description: string;
  tone: ReviewScoreTone;
} {
  if (score >= 9.5) return { title: "You owned that", description: "Clear, natural, and in control the whole way.", tone: "success" };
  if (score >= 8) return { title: "Ready for the real thing", description: "You’d handle this outside the app.", tone: "success" };
  // Score bands describe the language only. Whether the scenario goal was met
  // comes from the review's own evidence, never from the number.
  if (score >= 6.5) return { title: "You got through it", description: "You kept it moving, but the language was limited.", tone: "primary" };
  if (score >= 5) return { title: "Rough but alive", description: "You kept it going — one or two moves need work.", tone: "amber" };
  return { title: "It fell apart", description: "Good. Now retry the hard part.", tone: "danger" };
}

export function reviewScoreToneColors(tone: ReviewScoreTone) {
  switch (tone) {
    case "success": return { colors: ["#0891b2", "#0d9488", "#059669"], pointer: "#047857" };
    case "primary": return { colors: ["#0284c7", "#2563eb", "#1d4ed8"], pointer: "#1d4ed8" };
    case "amber": return { colors: ["#ca8a04", "#d97706", "#ea580c"], pointer: "#c2410c" };
    case "danger": return { colors: ["#e11d48", "#dc2626", "#b91c1c"], pointer: "#b91c1c" };
  }
}

export function reviewGaugeGeometry(size: "sm" | "lg" | "xl") {
  const pad = 4;
  if (size === "xl") {
    const centerX = 100, centerY = 80, radius = 64, strokeWidth = 16;
    const top = centerY - radius - strokeWidth / 2 - pad;
    const valueFontSize = 42, denominatorFontSize = 16, gap = 10;
    const valueY = centerY + 34;
    const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
    const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
    return { centerX, centerY, radius, strokeWidth, needleLength: 48, needleWidth: 5, hubRadius: 8, hubDot: 4, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
  }
  if (size === "lg") {
    const centerX = 100, centerY = 78, radius = 60, strokeWidth = 14;
    const top = centerY - radius - strokeWidth / 2 - pad;
    const valueFontSize = 38, denominatorFontSize = 15, gap = 8;
    const valueY = centerY + 32;
    const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
    const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
    return { centerX, centerY, radius, strokeWidth, needleLength: 44, needleWidth: 5, hubRadius: 7, hubDot: 3.5, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
  }
  const centerX = 100, centerY = 76, radius = 56, strokeWidth = 12;
  const top = centerY - radius - strokeWidth / 2 - pad;
  const valueFontSize = 28, denominatorFontSize = 11, gap = 7;
  const valueY = centerY + 28;
  const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
  const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
  return { centerX, centerY, radius, strokeWidth, needleLength: 40, needleWidth: 4, hubRadius: 6, hubDot: 3, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
}

export function reviewGaugePoint(centerX: number, centerY: number, radius: number, angleDeg: number) {
  const angleRad = (Math.PI / 180) * angleDeg;
  return { x: centerX + radius * Math.cos(angleRad), y: centerY - radius * Math.sin(angleRad) };
}

export function reviewGaugeArc(centerX: number, centerY: number, radius: number, startAngle: number, endAngle: number) {
  const start = reviewGaugePoint(centerX, centerY, radius, startAngle);
  const end = reviewGaugePoint(centerX, centerY, radius, endAngle);
  const largeArcFlag = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}
