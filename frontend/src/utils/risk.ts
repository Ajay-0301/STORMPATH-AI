import type { Checkpoint, ForecastSnapshot, RiskLevel } from "../types/stormpath";

export const RISK_COLORS: Record<
  RiskLevel,
  { hex: string; bg: string; border: string; text: string; label: string }
> = {
  Low: {
    hex: "#1c5d3b",
    bg: "bg-[#1c5d3b]/15",
    border: "border-[#1c5d3b]",
    text: "text-[#14472c]",
    label: "Low Risk",
  },
  Moderate: {
    hex: "#d97706",
    bg: "bg-amber-500/20",
    border: "border-[#92400e]",
    text: "text-[#78350f]",
    label: "Moderate Risk",
  },
  High: {
    hex: "#ba491b",
    bg: "bg-[#ba491b]/20",
    border: "border-[#ba491b]",
    text: "text-[#8c320e]",
    label: "High Risk",
  },
  Severe: {
    hex: "#dc2626",
    bg: "bg-red-600/20",
    border: "border-red-700",
    text: "text-red-900",
    label: "Severe Risk",
  },
  "No Travel": {
    hex: "#7f1d1d",
    bg: "bg-[#7f1d1d]",
    border: "border-[#18120e]",
    text: "text-[#faf6ec]",
    label: "No Travel",
  },
  Unavailable: {
    hex: "#6b6254",
    bg: "bg-[#dfd5bc]",
    border: "border-[#574d3f]",
    text: "text-[#3d352a]",
    label: "Unavailable",
  },
};

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

export function formatWeight(lb: number): string {
  return `${Math.round(lb).toLocaleString()} lb`;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Unavailable";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getCheckpointAtOffset(
  cp: Checkpoint,
  offsetHours: number
): Checkpoint {
  if (offsetHours === 0 || !cp.forecast_timeline) {
    return cp;
  }
  const key = String(offsetHours);
  const snap: ForecastSnapshot | undefined = cp.forecast_timeline[key];
  if (!snap) {
    return cp;
  }
  return {
    ...cp,
    forecast_available: snap.forecast_available,
    forecast_timestamp: snap.forecast_timestamp,
    wind_mph: snap.wind_mph,
    rain_in_hr: snap.rain_in_hr,
    snow_in_hr: snap.snow_in_hr,
    temperature_f: snap.temperature_f,
    weather_condition: snap.weather_condition,
    final_risk: snap.final_risk,
    risk_score: snap.risk_score,
    explanation: snap.explanation,
  };
}
