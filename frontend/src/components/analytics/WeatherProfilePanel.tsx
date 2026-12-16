import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CloudSnow, Droplets, Pause, Play, Thermometer, Wind } from "lucide-react";
import type { RouteOption } from "../../types/stormpath";
import { getCheckpointAtOffset } from "../../utils/risk";

interface WeatherProfilePanelProps {
  route: RouteOption;
  offsets: number[];
  selectedOffset: number;
  onChangeOffset: (offset: number) => void;
}

export const WeatherProfilePanel: React.FC<WeatherProfilePanelProps> = ({
  route,
  offsets,
  selectedOffset,
  onChangeOffset,
}) => {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || offsets.length === 0) return;
    const timer = setInterval(() => {
      const idx = offsets.indexOf(selectedOffset);
      const nextIdx = idx >= 0 && idx < offsets.length - 1 ? idx + 1 : 0;
      onChangeOffset(offsets[nextIdx]);
    }, 1200);
    return () => clearInterval(timer);
  }, [playing, offsets, selectedOffset, onChangeOffset]);

  const { chartData, extremes } = useMemo(() => {
    let maxWind = 0;
    let maxRain = 0;
    let maxSnow = 0;
    let minTemp: number | null = null;
    let maxTemp: number | null = null;

    const data = route.checkpoints.map((raw) => {
      const cp = getCheckpointAtOffset(raw, selectedOffset);
      const w = cp.wind_mph ?? 0;
      const r = cp.rain_in_hr ?? 0;
      const s = cp.snow_in_hr ?? 0;
      const t = cp.temperature_f;

      if (w > maxWind) maxWind = w;
      if (r > maxRain) maxRain = r;
      if (s > maxSnow) maxSnow = s;
      if (t !== null) {
        minTemp = minTemp === null ? t : Math.min(minTemp, t);
        maxTemp = maxTemp === null ? t : Math.max(maxTemp, t);
      }

      return {
        mile: `${cp.distance_from_origin_miles.toFixed(0)}mi`,
        wind: cp.wind_mph,
        temp: cp.temperature_f,
        rain: cp.rain_in_hr,
        condition: cp.weather_condition,
      };
    });

    return {
      chartData: data,
      extremes: {
        maxWind,
        maxRain,
        maxSnow,
        minTemp: minTemp as number | null,
        maxTemp: maxTemp as number | null,
      },
    };
  }, [route, selectedOffset]);

  return (
    <div className="brutal-card-light p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#18120E] pb-2.5">
        <div>
          <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E]">
            WX // Corridor Atmospheric Profile — {route.name} (+{selectedOffset}h)
          </h3>
          <p className="font-editorial italic text-sm text-[#574D3F]">
            Mile-by-mile wind shear, temperature gradient &amp; storm timelapse across your route.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className={`px-3 py-1.5 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] flex items-center gap-1.5 cursor-pointer shadow-[2px_2px_0_#18120E] ${
            playing
              ? "bg-[#BA491B] text-[#FAF6EC]"
              : "bg-[#1C5D3B] text-[#FAF6EC]"
          }`}
        >
          {playing ? (
            <>
              <Pause className="h-3.5 w-3.5" /> PAUSE TIMELAPSE
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" /> PLAY 48H TIMELAPSE
            </>
          )}
        </button>
      </div>

      {/* Extreme Weather Telemetry Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-[#EBE3CF] border-[1.5px] border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F] flex items-center gap-1">
            <Wind className="h-3 w-3 text-[#BA491B]" /> Peak Wind
          </div>
          <div className="font-display text-base text-[#18120E] mt-0.5">
            {extremes.maxWind.toFixed(1)} mph
          </div>
        </div>
        <div className="bg-[#EBE3CF] border-[1.5px] border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F] flex items-center gap-1">
            <Droplets className="h-3 w-3 text-[#3B82F6]" /> Max Rain
          </div>
          <div className="font-display text-base text-[#18120E] mt-0.5">
            {extremes.maxRain.toFixed(2)} in/hr
          </div>
        </div>
        <div className="bg-[#EBE3CF] border-[1.5px] border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F] flex items-center gap-1">
            <CloudSnow className="h-3 w-3 text-[#1C5D3B]" /> Max Snow
          </div>
          <div className="font-display text-base text-[#18120E] mt-0.5">
            {extremes.maxSnow.toFixed(2)} in/hr
          </div>
        </div>
        <div className="bg-[#EBE3CF] border-[1.5px] border-[#18120E] p-2.5">
          <div className="font-mono text-[9px] font-bold uppercase text-[#574D3F] flex items-center gap-1">
            <Thermometer className="h-3 w-3 text-[#BA491B]" /> Temp Span
          </div>
          <div className="font-display text-base text-[#18120E] mt-0.5">
            {extremes.minTemp !== null && extremes.maxTemp !== null
              ? `${extremes.minTemp.toFixed(0)}° – ${extremes.maxTemp.toFixed(0)}°F`
              : "N/A"}
          </div>
        </div>
      </div>

      {/* Atmospheric Profile Chart */}
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#D1C7B0" />
            <XAxis dataKey="mile" stroke="#18120E" fontSize={11} />
            <YAxis yAxisId="left" stroke="#BA491B" fontSize={11} unit=" mph" />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#1C5D3B"
              fontSize={11}
              unit="°F"
            />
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
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="wind"
              name="Wind (mph)"
              fill="#BA491B"
              fillOpacity={0.22}
              stroke="#BA491B"
              strokeWidth={2.5}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="temp"
              name="Temp (°F)"
              stroke="#1C5D3B"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#1C5D3B" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
