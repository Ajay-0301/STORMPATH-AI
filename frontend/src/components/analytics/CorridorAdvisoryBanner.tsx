import React, { useMemo } from "react";
import { Crosshair, ShieldAlert, Thermometer, Wind } from "lucide-react";
import type { Checkpoint, RiskLevel, RouteOption } from "../../types/stormpath";
import { getCheckpointAtOffset } from "../../utils/risk";

interface CorridorAdvisoryBannerProps {
  route: RouteOption;
  forecastOffsetHours: number;
  onLocateCheckpoint: (cp: Checkpoint) => void;
}

const RISK_ORDER: Record<RiskLevel, number> = {
  Unavailable: 0,
  Low: 1,
  Moderate: 2,
  High: 3,
  Severe: 4,
  "No Travel": 5,
};

function getSpeedAdvisory(worstRisk: RiskLevel): {
  speed: string;
  directive: string;
  bg: string;
  text: string;
} {
  switch (worstRisk) {
    case "No Travel":
      return {
        speed: "0 MPH — HALT",
        directive: "Park at nearest safe staging area. Do not dispatch.",
        bg: "bg-[#7F1D1D]",
        text: "text-[#FAF6EC]",
      };
    case "Severe":
      return {
        speed: "30–35 MPH MAX",
        directive: "Severe corridor hazard. Consider delaying departure.",
        bg: "bg-[#DC2626]",
        text: "text-[#FAF6EC]",
      };
    case "High":
      return {
        speed: "45 MPH MAX",
        directive: "High crosswind / slick road risk for loaded trailers.",
        bg: "bg-[#BA491B]",
        text: "text-[#FAF6EC]",
      };
    case "Moderate":
      return {
        speed: "55 MPH MAX",
        directive: "Moderate weather exposure. Increase following distance.",
        bg: "bg-[#D97706]",
        text: "text-[#FAF6EC]",
      };
    case "Low":
      return {
        speed: "65–70 MPH",
        directive: "Corridor clear. Normal commercial operating speed.",
        bg: "bg-[#1C5D3B]",
        text: "text-[#FAF6EC]",
      };
    default:
      return {
        speed: "VERIFY WX",
        directive: "Forecast unavailable for one or more checkpoints.",
        bg: "bg-[#574D3F]",
        text: "text-[#FAF6EC]",
      };
  }
}

export const CorridorAdvisoryBanner: React.FC<CorridorAdvisoryBannerProps> = ({
  route,
  forecastOffsetHours,
  onLocateCheckpoint,
}) => {
  const summary = useMemo(() => {
    const cps = route.checkpoints.map((c) =>
      getCheckpointAtOffset(c, forecastOffsetHours)
    );
    let worstCp: Checkpoint | null = null;
    let maxWind = 0;
    let minTemp: number | null = null;
    let maxTemp: number | null = null;

    for (const cp of cps) {
      if (
        !worstCp ||
        RISK_ORDER[cp.final_risk] > RISK_ORDER[worstCp.final_risk]
      ) {
        worstCp = cp;
      }
      if (cp.wind_mph !== null && cp.wind_mph > maxWind) {
        maxWind = cp.wind_mph;
      }
      if (cp.temperature_f !== null) {
        minTemp =
          minTemp === null ? cp.temperature_f : Math.min(minTemp, cp.temperature_f);
        maxTemp =
          maxTemp === null ? cp.temperature_f : Math.max(maxTemp, cp.temperature_f);
      }
    }

    const worstRisk: RiskLevel = worstCp?.final_risk || "Unavailable";
    return {
      worstCp,
      worstRisk,
      maxWind,
      minTemp,
      maxTemp,
      advisory: getSpeedAdvisory(worstRisk),
    };
  }, [route, forecastOffsetHours]);

  const { worstCp, maxWind, minTemp, maxTemp, advisory } = summary;

  return (
    <div className="brutal-card-light overflow-hidden">
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Speed Advisory Pill */}
        <div
          className={`md:col-span-4 px-4 py-3 flex items-center gap-3 border-b-[1.5px] md:border-b-0 md:border-r-[1.5px] border-[#18120E] ${advisory.bg} ${advisory.text}`}
        >
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <div>
            <div className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] opacity-85">
              SAFE SPEED ADVISORY
            </div>
            <div className="font-display text-base leading-tight">
              {advisory.speed}
            </div>
          </div>
        </div>

        {/* Telemetry & Locate Worst Checkpoint */}
        <div className="md:col-span-8 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-[#FAF6EC]">
          <div className="space-y-0.5">
            <div className="font-editorial italic text-base text-[#18120E]">
              {advisory.directive}
            </div>
            <div className="font-mono text-[10px] text-[#574D3F] flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">
                <Wind className="h-3 w-3 text-[#BA491B]" />
                PEAK WIND: {maxWind.toFixed(1)} MPH
              </span>
              {minTemp !== null && maxTemp !== null && (
                <span className="flex items-center gap-1">
                  <Thermometer className="h-3 w-3 text-[#1C5D3B]" />
                  TEMP: {minTemp.toFixed(0)}°F – {maxTemp.toFixed(0)}°F
                </span>
              )}
            </div>
          </div>

          {worstCp && (
            <button
              type="button"
              onClick={() => onLocateCheckpoint(worstCp)}
              className="px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] bg-[#EBE3CF] hover:bg-[#18120E] hover:text-[#FAF6EC] flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#BA491B]" />
              LOCATE PEAK ({worstCp.checkpoint_id.split("-")[1] || worstCp.checkpoint_id})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
