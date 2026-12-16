import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Checkpoint, RouteOption } from "../../types/stormpath";
import {
  RISK_COLORS,
  formatTimestamp,
  getCheckpointAtOffset,
} from "../../utils/risk";

interface TripAnalysisPanelProps {
  routes: RouteOption[];
  selectedRoute: RouteOption;
  forecastOffsetHours: number;
  onSelectCheckpoint: (cp: Checkpoint) => void;
}

export const TripAnalysisPanel: React.FC<TripAnalysisPanelProps> = ({
  routes,
  selectedRoute,
  forecastOffsetHours,
  onSelectCheckpoint,
}) => {
  const chartData = routes.map((r) => ({
    name: r.name,
    Low: r.analytics.low_risk_miles,
    Moderate: r.analytics.moderate_risk_miles,
    High: r.analytics.high_risk_miles,
    Severe: r.analytics.severe_risk_miles,
    "No Travel": r.analytics.no_travel_miles,
  }));

  const checkpoints = selectedRoute.checkpoints.map((cp) =>
    getCheckpointAtOffset(cp, forecastOffsetHours)
  );

  return (
    <div className="space-y-5">
      <div className="brutal-card-light p-4">
        <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E] mb-3 border-b-[1.5px] border-[#18120E] pb-2">
          CHRT // Risk Exposure Distribution by Route (Miles)
        </h3>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#D1C7B0" />
              <XAxis dataKey="name" stroke="#18120E" fontSize={12} />
              <YAxis stroke="#18120E" fontSize={12} unit=" mi" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FAF6EC",
                  borderColor: "#18120E",
                  borderWidth: "1.5px",
                  color: "#18120E",
                  fontSize: "12px",
                  boxShadow: "3px 3px 0 #18120E",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Low" stackId="a" fill="#1C5D3B" />
              <Bar dataKey="Moderate" stackId="a" fill="#D97706" />
              <Bar dataKey="High" stackId="a" fill="#BA491B" />
              <Bar dataKey="Severe" stackId="a" fill="#DC2626" />
              <Bar dataKey="No Travel" stackId="a" fill="#7F1D1D" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Detailed Checkpoint Audit Table */}
      <div className="brutal-card-light overflow-hidden">
        <div className="px-4 py-3 border-b-[1.5px] border-[#18120E] bg-[#EBE3CF] flex items-center justify-between">
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E]">
            AUD // Checkpoint Weather &amp; Load Audit — {selectedRoute.name}
          </h3>
          <span className="font-mono text-[11px] font-bold px-2 py-0.5 bg-[#FAF6EC] border border-[#18120E]">
            +{forecastOffsetHours}H FORECAST
          </span>
        </div>
        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#DFD5BC] font-mono text-[10px] uppercase text-[#18120E] sticky top-0 border-b-[1.5px] border-[#18120E]">
              <tr>
                <th className="px-3 py-2.5">CP</th>
                <th className="px-3 py-2.5">Dist</th>
                <th className="px-3 py-2.5">ETA</th>
                <th className="px-3 py-2.5">Wind</th>
                <th className="px-3 py-2.5">Rain</th>
                <th className="px-3 py-2.5">Snow</th>
                <th className="px-3 py-2.5">Final Risk</th>
                <th className="px-3 py-2.5">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18120E]/20">
              {checkpoints.map((cp) => {
                const style = RISK_COLORS[cp.final_risk];
                return (
                  <tr
                    key={cp.checkpoint_id}
                    onClick={() => onSelectCheckpoint(cp)}
                    className="hover:bg-[#EBE3CF] cursor-pointer"
                  >
                    <td className="px-3 py-2 font-mono font-bold text-[#BA491B]">
                      {cp.checkpoint_id}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {cp.distance_from_origin_miles.toFixed(1)} mi
                    </td>
                    <td className="px-3 py-2 font-mono text-[#574D3F]">
                      {formatTimestamp(cp.eta_iso)}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {cp.wind_mph !== null
                        ? `${cp.wind_mph.toFixed(1)} mph`
                        : "N/A"}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {cp.rain_in_hr !== null
                        ? `${cp.rain_in_hr.toFixed(2)} in/hr`
                        : "N/A"}
                    </td>
                    <td className="px-3 py-2 font-mono">
                      {cp.snow_in_hr !== null
                        ? `${cp.snow_in_hr.toFixed(2)} in/hr`
                        : "N/A"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase border ${style.bg} ${style.border} ${style.text}`}
                      >
                        {cp.final_risk}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-editorial italic text-sm text-[#18120E] max-w-xs">
                      {cp.explanation}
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
