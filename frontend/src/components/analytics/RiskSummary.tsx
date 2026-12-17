import React from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import type { RouteOption, RouteRecommendation } from "../../types/stormpath";
import { formatDuration } from "../../utils/risk";

interface RiskSummaryProps {
  recommendation: RouteRecommendation;
  routes: RouteOption[];
  limitationNote?: string | null;
}

export const RiskSummary: React.FC<RiskSummaryProps> = ({
  recommendation,
  routes,
  limitationNote,
}) => {
  const recommended =
    routes.find((r) => r.id === recommendation.recommended_route_id) ||
    routes[0];
  if (!recommended) return null;

  const a = recommended.analytics;
  const isNoTravel = recommendation.all_routes_no_travel;

  return (
    <div
      className={`border-[1.5px] border-[#18120E] shadow-[4px_4px_0_#18120E] p-4 space-y-3 ${
        isNoTravel ? "bg-[#7F1D1D] text-[#FAF6EC]" : "bg-[#FAF6EC] text-[#18120E]"
      }`}
    >
      <div className="flex items-start justify-between gap-3 border-b-[1.5px] border-current/25 pb-2.5">
        <div className="flex items-start gap-2.5">
          {isNoTravel ? (
            <ShieldAlert className="h-5 w-5 text-[#FAF6EC] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-[#1C5D3B] shrink-0 mt-0.5" />
          )}
          <div>
            <div
              className={`font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${
                isNoTravel ? "text-[#FDE68A]" : "text-[#BA491B]"
              }`}
            >
              VRD // Route Intelligence
            </div>
            <h3 className="font-display text-sm mt-0.5 leading-snug">
              {recommendation.headline}
            </h3>
          </div>
        </div>
        <span
          className="px-2.5 py-1 font-mono text-[11px] font-bold border-[1.5px] border-[#18120E] shrink-0 bg-[#EBE3CF] text-[#18120E]"
        >
          {recommended.name}
        </span>
      </div>

      {/* Key KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            Distance
          </div>
          <div className="font-display text-sm mt-0.5">
            {a.total_distance_miles.toFixed(1)} mi
          </div>
        </div>
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            Est. Duration
          </div>
          <div className="font-display text-sm mt-0.5">
            {formatDuration(a.duration_minutes)}
          </div>
        </div>
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            Avg Risk Score
          </div>
          <div className="font-display text-sm text-[#1C5D3B] mt-0.5">
            {a.average_risk_score.toFixed(2)} / 5.0
          </div>
        </div>
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            Severe Miles
          </div>
          <div className="font-display text-sm text-red-700 mt-0.5">
            {a.severe_risk_miles.toFixed(1)} mi
          </div>
        </div>
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            High-Risk Miles
          </div>
          <div className="font-display text-sm text-[#BA491B] mt-0.5">
            {a.high_risk_miles.toFixed(1)} mi
          </div>
        </div>
        <div className="bg-[#EBE3CF] text-[#18120E] border border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F]">
            Affected CPs
          </div>
          <div className="font-display text-sm mt-0.5">
            {a.affected_checkpoints} / {a.checkpoint_count}
          </div>
        </div>
      </div>

      {/* Reasoning bullets */}
      <ul className="space-y-1 font-editorial italic text-base leading-snug">
        {recommendation.reasons.map((reason, idx) => (
          <li key={idx} className="flex items-start gap-2">
            <span className="font-mono not-italic text-xs font-bold mt-1">
              →
            </span>
            <span>{reason}</span>
          </li>
        ))}
      </ul>

      {limitationNote && (
        <div className="flex items-start gap-2 bg-[#DFD5BC] text-[#18120E] border border-[#18120E] px-3 py-2 text-[11px] font-medium">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#BA491B]" />
          <span>{limitationNote}</span>
        </div>
      )}

      {a.unavailable_checkpoints > 0 && (
        <div className="flex items-start gap-2 bg-[#EBE3CF] text-[#18120E] border border-[#18120E] px-3 py-2 text-[11px] font-medium">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#BA491B]" />
          <span>
            {a.unavailable_checkpoints} checkpoint(s) could not be weather-verified. They are marked Unavailable and must not be treated as Low risk.
          </span>
        </div>
      )}
    </div>
  );
};
