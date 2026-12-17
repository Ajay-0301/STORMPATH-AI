import React from "react";
import { Clock4, Sparkles } from "lucide-react";
import type { DepartureIntelligence } from "../../types/stormpath";
import { formatDuration, formatTimestamp } from "../../utils/risk";

interface DepartureIntelligencePanelProps {
  intelligence: DepartureIntelligence;
}

export const DepartureIntelligencePanel: React.FC<
  DepartureIntelligencePanelProps
> = ({ intelligence }) => {
  return (
    <div className="brutal-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#18120E] pb-2">
        <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E] flex items-center gap-2">
          <Clock4 className="h-3.5 w-3.5 text-[#BA491B]" />
          DEP // Departure Time Intelligence
        </h3>
        <span className="font-mono text-[11px] font-bold px-2 py-0.5 bg-[#1C5D3B] text-[#FAF6EC] border border-[#18120E]">
          OPTIMAL:{" "}
          {intelligence.best_offset_hours === 0
            ? "NOW"
            : `+${intelligence.best_offset_hours}H`}
        </span>
      </div>

      <div className="bg-[#FAF6EC] border-[1.5px] border-[#18120E] px-3 py-2.5 font-editorial italic text-base text-[#18120E] flex items-start gap-2">
        <Sparkles className="h-4 w-4 text-[#BA491B] shrink-0 mt-1" />
        <span>{intelligence.advice}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {intelligence.options.map((opt) => {
          const isBest = opt.offset_hours === intelligence.best_offset_hours;
          return (
            <div
              key={opt.offset_hours}
              className={`border-[1.5px] border-[#18120E] p-3 ${
                isBest
                  ? "bg-[#FAF6EC] shadow-[3px_3px_0_#1C5D3B]"
                  : "bg-[#DFD5BC] shadow-[2.5px_2.5px_0_#18120E]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm text-[#18120E]">
                  {opt.label}
                </span>
                {isBest && (
                  <span className="font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 bg-[#1C5D3B] text-[#FAF6EC]">
                    BEST
                  </span>
                )}
              </div>
              <div className="font-mono text-[10px] text-[#574D3F] mt-0.5">
                {formatTimestamp(opt.departure_iso)}
              </div>

              <div className="mt-2.5 space-y-1 text-[11px] border-t border-[#18120E]/20 pt-2">
                <div className="flex justify-between">
                  <span className="text-[#574D3F]">Route:</span>
                  <span className="font-bold text-[#18120E]">
                    {opt.recommended_route_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#574D3F]">Severe:</span>
                  <span className="font-mono font-bold text-red-700">
                    {opt.severe_risk_miles.toFixed(1)} mi
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#574D3F]">High:</span>
                  <span className="font-mono font-bold text-[#BA491B]">
                    {opt.high_risk_miles.toFixed(1)} mi
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#574D3F]">Avg / ETA:</span>
                  <span className="font-mono font-bold text-[#18120E]">
                    {opt.average_risk_score.toFixed(2)} •{" "}
                    {formatDuration(opt.duration_minutes)}
                  </span>
                </div>
              </div>

              {!opt.forecast_complete && (
                <div className="mt-2 font-mono text-[9px] uppercase text-[#BA491B] font-bold">
                  Weather verification incomplete
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
