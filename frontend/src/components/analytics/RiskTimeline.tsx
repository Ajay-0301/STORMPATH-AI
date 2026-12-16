import React from "react";
import { Flag, MapPin } from "lucide-react";
import type { Checkpoint, RouteOption } from "../../types/stormpath";
import {
  RISK_COLORS,
  formatTimestamp,
  getCheckpointAtOffset,
} from "../../utils/risk";

interface RiskTimelineProps {
  route: RouteOption;
  forecastOffsetHours: number;
  highlightedCheckpointId: string | null;
  onSelectCheckpoint: (cp: Checkpoint) => void;
}

export const RiskTimeline: React.FC<RiskTimelineProps> = ({
  route,
  forecastOffsetHours,
  highlightedCheckpointId,
  onSelectCheckpoint,
}) => {
  const checkpoints = route.checkpoints.map((cp) =>
    getCheckpointAtOffset(cp, forecastOffsetHours)
  );

  return (
    <div className="brutal-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b-[1.5px] border-[#18120E] pb-2">
        <div>
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E]">
            TL // Weather Risk Timeline — {route.name}
          </h3>
          <p className="font-editorial italic text-sm text-[#574D3F]">
            Click any checkpoint to locate it on the corridor map.
          </p>
        </div>
        <span className="font-mono text-[11px] font-bold px-2 py-0.5 bg-[#FAF6EC] border border-[#18120E]">
          {checkpoints.length} CHECKPOINTS
        </span>
      </div>

      <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2">
        {/* Start Node */}
        <div className="shrink-0 w-24 border-[1.5px] border-[#18120E] bg-[#1C5D3B] text-[#FAF6EC] p-2.5 flex flex-col justify-between shadow-[2.5px_2.5px_0_#18120E]">
          <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase">
            <MapPin className="h-3 w-3" /> Start
          </div>
          <div className="font-display text-sm mt-1">0.0 mi</div>
        </div>

        {checkpoints.map((cp) => {
          const style = RISK_COLORS[cp.final_risk];
          const active = highlightedCheckpointId === cp.checkpoint_id;
          return (
            <button
              key={cp.checkpoint_id}
              type="button"
              onClick={() => onSelectCheckpoint(cp)}
              className={`shrink-0 w-46 text-left border-[1.5px] border-[#18120E] p-2.5 transition-all cursor-pointer ${
                active
                  ? "bg-[#FAF6EC] shadow-[4px_4px_0_#BA491B] -translate-y-0.5"
                  : "bg-[#FAF6EC] hover:bg-[#DFD5BC] shadow-[2.5px_2.5px_0_#18120E]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-bold text-[#BA491B]">
                  {cp.checkpoint_id.split("-")[1] || cp.checkpoint_id}
                </span>
                <span
                  className={`px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase border ${style.bg} ${style.border} ${style.text}`}
                >
                  {cp.final_risk}
                </span>
              </div>

              <div className="mt-1.5 font-display text-sm text-[#18120E]">
                {cp.distance_from_origin_miles.toFixed(1)} mi
              </div>
              <div className="font-editorial italic text-sm text-[#3D352A] truncate">
                {cp.weather_condition}
              </div>
              <div className="font-mono text-[10px] text-[#574D3F] mt-1">
                ETA {formatTimestamp(cp.eta_iso)}
              </div>
            </button>
          );
        })}

        {/* Destination Node */}
        <div className="shrink-0 w-24 border-[1.5px] border-[#18120E] bg-[#BA491B] text-[#FAF6EC] p-2.5 flex flex-col justify-between shadow-[2.5px_2.5px_0_#18120E]">
          <div className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase">
            <Flag className="h-3 w-3" /> Dest
          </div>
          <div className="font-display text-sm mt-1">
            {route.distance_miles.toFixed(1)} mi
          </div>
        </div>
      </div>
    </div>
  );
};
