import React from "react";
import { Award, Check, Plus } from "lucide-react";
import type { RouteOption } from "../../types/stormpath";
import { formatDuration } from "../../utils/risk";

interface RouteComparisonProps {
  routes: RouteOption[];
  recommendedRouteId: string;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
}

export const RouteComparison: React.FC<RouteComparisonProps> = ({
  routes,
  recommendedRouteId,
  selectedRouteId,
  onSelectRoute,
}) => {
  return (
    <div className="space-y-5">
      {/* Stacked Editorial Route Cards (inspired by REQ / 01 stacked horizontal bars) */}
      <div className="space-y-3">
        {routes.map((r, idx) => {
          const isRecommended = r.id === recommendedRouteId;
          const isSelected = r.id === selectedRouteId;
          const a = r.analytics;
          const total = Math.max(a.total_distance_miles, 0.1);

          const segments = [
            { label: "Low", miles: a.low_risk_miles, color: "#1C5D3B" },
            { label: "Mod", miles: a.moderate_risk_miles, color: "#D97706" },
            { label: "High", miles: a.high_risk_miles, color: "#BA491B" },
            { label: "Sev", miles: a.severe_risk_miles, color: "#DC2626" },
            { label: "NT", miles: a.no_travel_miles, color: "#7F1D1D" },
          ];

          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRoute(r.id)}
              className={`w-full text-left border-[1.5px] border-[#18120E] p-4 transition-all cursor-pointer flex flex-col md:flex-row md:items-center gap-4 ${
                isSelected
                  ? "bg-[#FAF6EC] shadow-[5px_5px_0_#BA491B]"
                  : isRecommended
                  ? "bg-[#DFD5BC] shadow-[4px_4px_0_#18120E]"
                  : "bg-[#EBE3CF] shadow-[4px_4px_0_#18120E] hover:bg-[#FAF6EC]"
              }`}
            >
              {/* Index Code */}
              <div className="md:w-28 shrink-0 flex md:block items-center justify-between">
                <div className="font-mono text-xs font-bold tracking-[0.15em] text-[#BA491B]">
                  RTE / 0{idx + 1}
                </div>
                {isRecommended && (
                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 bg-[#1C5D3B] text-[#FAF6EC] font-mono text-[10px] font-bold uppercase border border-[#18120E]">
                    <Award className="h-3 w-3" /> BEST
                  </span>
                )}
              </div>

              {/* Main Route Info & Exposure Bar */}
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 border border-[#18120E]"
                      style={{ backgroundColor: r.color }}
                    />
                    <span className="font-display text-lg text-[#18120E]">
                      {r.name}
                    </span>
                    <span className="font-editorial italic text-base text-[#574D3F]">
                      — {a.total_distance_miles.toFixed(1)} miles in{" "}
                      {formatDuration(a.duration_minutes)}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#18120E]">
                    AVG RISK {a.average_risk_score.toFixed(2)} •{" "}
                    {a.checkpoint_count} CPs
                  </span>
                </div>

                {/* Risk Distribution Bar */}
                <div className="h-3 w-full border border-[#18120E] bg-[#FAF6EC] flex overflow-hidden">
                  {segments.map((seg) =>
                    seg.miles > 0 ? (
                      <div
                        key={seg.label}
                        style={{
                          width: `${(seg.miles / total) * 100}%`,
                          backgroundColor: seg.color,
                        }}
                        title={`${seg.label}: ${seg.miles.toFixed(1)} mi`}
                      />
                    ) : null
                  )}
                </div>

                <div className="font-mono text-[10px] text-[#574D3F] flex flex-wrap gap-3">
                  <span>LOW: {a.low_risk_miles.toFixed(1)}mi</span>
                  <span>MOD: {a.moderate_risk_miles.toFixed(1)}mi</span>
                  <span className="text-[#BA491B] font-bold">
                    HIGH: {a.high_risk_miles.toFixed(1)}mi
                  </span>
                  <span className="text-red-700 font-bold">
                    SEV: {a.severe_risk_miles.toFixed(1)}mi
                  </span>
                  <span>NT: {a.no_travel_miles.toFixed(1)}mi</span>
                </div>
              </div>

              {/* Circular + / Check Action Button */}
              <div
                className={`h-9 w-9 rounded-full border-[1.5px] border-[#18120E] shrink-0 flex items-center justify-center ${
                  isRecommended || isSelected
                    ? "bg-[#1C5D3B] text-[#FAF6EC]"
                    : "bg-[#FAF6EC] text-[#18120E]"
                }`}
              >
                {isRecommended || isSelected ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Comparison Matrix Table */}
      <div className="brutal-card-light overflow-hidden">
        <div className="px-4 py-3 border-b-[1.5px] border-[#18120E] bg-[#EBE3CF] flex items-center justify-between">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E]">
            MTX // Lexicographical Comparison Table
          </h3>
          <span className="font-editorial italic text-sm text-[#574D3F]">
            Click any row to inspect on map
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#DFD5BC] font-mono text-[10px] uppercase text-[#18120E] border-b-[1.5px] border-[#18120E]">
              <tr>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-3 py-2.5">Distance</th>
                <th className="px-3 py-2.5">Duration</th>
                <th className="px-3 py-2.5">Low</th>
                <th className="px-3 py-2.5">Moderate</th>
                <th className="px-3 py-2.5 text-[#BA491B]">High</th>
                <th className="px-3 py-2.5 text-red-700">Severe</th>
                <th className="px-3 py-2.5">No Travel</th>
                <th className="px-3 py-2.5">Avg Risk</th>
                <th className="px-3 py-2.5">CPs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18120E]/20">
              {routes.map((r) => {
                const a = r.analytics;
                const isRec = r.id === recommendedRouteId;
                return (
                  <tr
                    key={r.id}
                    onClick={() => onSelectRoute(r.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedRouteId === r.id
                        ? "bg-[#EBE3CF]"
                        : "hover:bg-[#F4EFE3]"
                    }`}
                  >
                    <td className="px-4 py-2.5 font-bold text-[#18120E] flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 border border-[#18120E]"
                        style={{ backgroundColor: r.color }}
                      />
                      {r.name}
                      {isRec && (
                        <span className="font-mono text-[9px] px-1.5 py-0.5 bg-[#1C5D3B] text-[#FAF6EC]">
                          REC
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {a.total_distance_miles.toFixed(1)} mi
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {formatDuration(a.duration_minutes)}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {a.low_risk_miles.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {a.moderate_risk_miles.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#BA491B]">
                      {a.high_risk_miles.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-red-700">
                      {a.severe_risk_miles.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {a.no_travel_miles.toFixed(1)}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#1C5D3B]">
                      {a.average_risk_score.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {a.checkpoint_count}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
