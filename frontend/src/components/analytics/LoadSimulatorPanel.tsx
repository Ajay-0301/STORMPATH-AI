import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Gauge, Scale, Wind } from "lucide-react";
import type {
  Checkpoint,
  RiskLevel,
  RouteOption,
  TripSummary,
} from "../../types/stormpath";
import {
  formatDuration,
  formatTimestamp,
  formatWeight,
  getCheckpointAtOffset,
} from "../../utils/risk";

interface LoadSimulatorPanelProps {
  route: RouteOption;
  tripSummary: TripSummary;
  forecastOffsetHours: number;
}

const RISK_ORDER: Record<RiskLevel, number> = {
  Unavailable: 0,
  Low: 1,
  Moderate: 2,
  High: 3,
  Severe: 4,
  "No Travel": 5,
};

function classifyWind(w: number): RiskLevel {
  if (w >= 55) return "No Travel";
  if (w >= 45) return "Severe";
  if (w >= 35) return "High";
  if (w >= 25) return "Moderate";
  return "Low";
}

function classifyRain(r: number): RiskLevel {
  if (r > 1.0) return "No Travel";
  if (r >= 0.5) return "Severe";
  if (r > 0.25) return "High";
  if (r >= 0.1) return "Moderate";
  return "Low";
}

function classifySnow(s: number): RiskLevel {
  if (s > 3.0) return "No Travel";
  if (s >= 2.0) return "Severe";
  if (s > 1.0) return "High";
  if (s >= 0.5) return "Moderate";
  return "Low";
}

function simulateCheckpointWithLoad(
  cp: Checkpoint,
  simulatedLoadLb: number,
  extraGustMph: number
): { finalRisk: RiskLevel; overridden: boolean } {
  if (!cp.forecast_available || cp.wind_mph === null) {
    return { finalRisk: cp.final_risk, overridden: false };
  }

  const effectiveWind = cp.wind_mph + extraGustMph;
  const baseWindRisk = classifyWind(effectiveWind);
  let windRisk = baseWindRisk;
  let overridden = false;

  if (effectiveWind >= 55) {
    windRisk = "No Travel";
  } else if (effectiveWind >= 45 && simulatedLoadLb > 30000) {
    windRisk = "No Travel";
    overridden = windRisk !== baseWindRisk;
  } else if (effectiveWind >= 35 && simulatedLoadLb > 40000) {
    windRisk = "Severe";
    overridden = windRisk !== baseWindRisk;
  }

  const rainRisk =
    cp.rain_in_hr !== null ? classifyRain(cp.rain_in_hr) : cp.rain_risk;
  const snowRisk =
    cp.snow_in_hr !== null ? classifySnow(cp.snow_in_hr) : cp.snow_risk;

  const candidates: RiskLevel[] = [windRisk, rainRisk, snowRisk];
  const finalRisk = candidates.reduce((best, cur) =>
    RISK_ORDER[cur] > RISK_ORDER[best] ? cur : best
  );

  return { finalRisk, overridden };
}

export const LoadSimulatorPanel: React.FC<LoadSimulatorPanelProps> = ({
  route,
  tripSummary,
  forecastOffsetHours,
}) => {
  const [simLoad, setSimLoad] = useState<number>(
    Math.round(tripSummary.load_weight_lb)
  );
  const [extraGustMph, setExtraGustMph] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSimLoad(Math.round(tripSummary.load_weight_lb));
  }, [tripSummary.load_weight_lb]);

  const simStats = useMemo(() => {
    let severeMiles = 0;
    let highMiles = 0;
    let noTravelMiles = 0;
    let overrideCount = 0;
    let peakWind = 0;

    for (const rawCp of route.checkpoints) {
      const cp = getCheckpointAtOffset(rawCp, forecastOffsetHours);
      if (cp.wind_mph !== null && cp.wind_mph + extraGustMph > peakWind) {
        peakWind = cp.wind_mph + extraGustMph;
      }
      const { finalRisk, overridden } = simulateCheckpointWithLoad(
        cp,
        simLoad,
        extraGustMph
      );
      if (overridden) overrideCount += 1;
      if (finalRisk === "Severe") severeMiles += cp.segment_miles;
      else if (finalRisk === "High") highMiles += cp.segment_miles;
      else if (finalRisk === "No Travel") noTravelMiles += cp.segment_miles;
    }

    return {
      severeMiles: Number(severeMiles.toFixed(1)),
      highMiles: Number(highMiles.toFixed(1)),
      noTravelMiles: Number(noTravelMiles.toFixed(1)),
      overrideCount,
      peakWind: Number(peakWind.toFixed(1)),
    };
  }, [route, simLoad, extraGustMph, forecastOffsetHours]);

  const handleCopyBrief = async () => {
    const hazards = route.checkpoints
      .map((c) => getCheckpointAtOffset(c, forecastOffsetHours))
      .filter((c) => c.final_risk !== "Low" && c.final_risk !== "Unavailable")
      .slice(0, 5)
      .map(
        (c) =>
          `- ${c.checkpoint_id} (${c.distance_from_origin_miles.toFixed(
            0
          )} mi @ ${formatTimestamp(c.eta_iso)}): ${c.final_risk.toUpperCase()} — ${
            c.weather_condition
          }, Wind ${c.wind_mph ?? "N/A"} mph`
      );

    const brief = [
      `STORMPATH AI // DRIVER DISPATCH BRIEF`,
      `Route: ${route.name} (${route.distance_miles.toFixed(
        1
      )} mi • ${formatDuration(route.duration_minutes)})`,
      `From: ${tripSummary.origin.display_name}`,
      `To: ${tripSummary.destination.display_name}`,
      `Departure: ${formatTimestamp(tripSummary.departure_datetime)}`,
      `Load Weight: ${formatWeight(simLoad)}`,
      `Exposure (+${forecastOffsetHours}h): ${simStats.noTravelMiles} mi No-Travel | ${simStats.severeMiles} mi Severe | ${simStats.highMiles} mi High`,
      hazards.length > 0
        ? `Key Checkpoints:\n${hazards.join("\n")}`
        : `Key Checkpoints: Clear/Low risk along all checkpoints.`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="brutal-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#18120E] pb-2">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E]">
          <Gauge className="h-3.5 w-3.5 text-[#BA491B]" />
          <span>SIM // Live Load Sensitivity &amp; Dispatch Brief</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExtraGustMph((g) => (g === 0 ? 25 : 0))}
            className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] flex items-center gap-1 cursor-pointer ${
              extraGustMph > 0
                ? "bg-[#BA491B] text-[#FAF6EC]"
                : "bg-[#FAF6EC] text-[#18120E] hover:bg-[#DFD5BC]"
            }`}
            title="Simulate +25 mph storm gust along the route to test load thresholds"
          >
            <Wind className="h-3 w-3" />
            {extraGustMph > 0 ? "+25 MPH GUST ON" : "TEST +25 MPH GUST"}
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="px-2.5 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] bg-[#1C5D3B] text-[#FAF6EC] hover:bg-[#14472C] flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" /> COPIED BRIEF
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> COPY DISPATCH BRIEF
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-6 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[10px] font-bold uppercase text-[#574D3F] flex items-center gap-1">
              <Scale className="h-3 w-3" /> Simulated Load Weight
            </span>
            <span className="font-display text-sm text-[#BA491B]">
              {formatWeight(simLoad)}
            </span>
          </div>
          <input
            type="range"
            min={10000}
            max={80000}
            step={1000}
            value={simLoad}
            onChange={(e) => setSimLoad(Number(e.target.value))}
            className="w-full accent-[#BA491B] cursor-pointer"
          />
          <div className="flex justify-between font-mono text-[9px] text-[#574D3F]">
            <span>10,000 lb</span>
            <span className="text-[#18120E] font-bold">
              Peak Wind: {simStats.peakWind} mph (Overrides at ≥35 mph)
            </span>
            <span>80,000 lb</span>
          </div>
        </div>

        <div className="md:col-span-6 grid grid-cols-4 gap-2">
          <div className="bg-[#FAF6EC] border border-[#18120E] p-2 text-center">
            <div className="font-mono text-[9px] text-[#574D3F] uppercase">
              Overrides
            </div>
            <div className="font-display text-sm text-[#BA491B]">
              {simStats.overrideCount}
            </div>
          </div>
          <div className="bg-[#FAF6EC] border border-[#18120E] p-2 text-center">
            <div className="font-mono text-[9px] text-[#574D3F] uppercase">
              High
            </div>
            <div className="font-display text-sm text-[#BA491B]">
              {simStats.highMiles}mi
            </div>
          </div>
          <div className="bg-[#FAF6EC] border border-[#18120E] p-2 text-center">
            <div className="font-mono text-[9px] text-[#574D3F] uppercase">
              Severe
            </div>
            <div className="font-display text-sm text-red-700">
              {simStats.severeMiles}mi
            </div>
          </div>
          <div className="bg-[#FAF6EC] border border-[#18120E] p-2 text-center">
            <div className="font-mono text-[9px] text-[#574D3F] uppercase">
              No Travel
            </div>
            <div className="font-display text-sm text-[#7F1D1D]">
              {simStats.noTravelMiles}mi
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
