import React from "react";
import { Clock } from "lucide-react";
import { formatTimestamp } from "../../utils/risk";

interface ForecastSliderProps {
  offsets: number[];
  selectedOffset: number;
  onChangeOffset: (offset: number) => void;
  departureIso: string;
}

export const ForecastSlider: React.FC<ForecastSliderProps> = ({
  offsets,
  selectedOffset,
  onChangeOffset,
  departureIso,
}) => {
  const baseDate = new Date(departureIso);
  const targetDate = Number.isNaN(baseDate.getTime())
    ? null
    : new Date(baseDate.getTime() + selectedOffset * 3600 * 1000);

  return (
    <div className="brutal-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#18120E]">
          <Clock className="h-3.5 w-3.5 text-[#BA491B]" />
          <span>48-Hour Corridor Forecast Window</span>
          <span className="px-2 py-0.5 bg-[#1C5D3B] text-[#FAF6EC] border border-[#18120E]">
            +{selectedOffset}H
          </span>
        </div>
        <div className="font-mono text-[11px] text-[#574D3F]">
          {targetDate
            ? `SNAPSHOT // ${formatTimestamp(targetDate.toISOString())}`
            : "SELECT OFFSET"}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {offsets.map((h) => {
          const active = selectedOffset === h;
          return (
            <button
              key={h}
              type="button"
              onClick={() => onChangeOffset(h)}
              className={`flex-1 min-w-[44px] py-1.5 font-mono text-xs font-bold border-[1.5px] border-[#18120E] transition-all cursor-pointer ${
                active
                  ? "bg-[#BA491B] text-[#FAF6EC] shadow-[2px_2px_0_#18120E]"
                  : "bg-[#FAF6EC] text-[#18120E] hover:bg-[#DFD5BC]"
              }`}
            >
              {h}h
            </button>
          );
        })}
      </div>
    </div>
  );
};
