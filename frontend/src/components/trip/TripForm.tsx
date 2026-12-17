import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Scale,
  SlidersHorizontal,
} from "lucide-react";
import { searchLocations } from "../../services/api";
import type { GeoLocation, TripAnalyzePayload } from "../../types/stormpath";
import { formatWeight } from "../../utils/risk";

interface TripFormProps {
  onSubmit: (payload: TripAnalyzePayload) => void;
  loading: boolean;
  loadingStage: string;
}

const INTERVAL_OPTIONS: (10 | 25 | 50)[] = [10, 25, 50];

export const TripForm: React.FC<TripFormProps> = ({
  onSubmit,
  loading,
  loadingStage,
}) => {
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoords, setOriginCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [destCoords, setDestCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);

  const [originSuggestions, setOriginSuggestions] = useState<GeoLocation[]>([]);
  const [destSuggestions, setDestSuggestions] = useState<GeoLocation[]>([]);
  const [showOriginDrop, setShowOriginDrop] = useState(false);
  const [showDestDrop, setShowDestDrop] = useState(false);

  const now = new Date();
  const defaultDate = now.toISOString().slice(0, 10);
  const defaultTime = now.toTimeString().slice(0, 5);

  const [departureDate, setDepartureDate] = useState(defaultDate);
  const [departureTime, setDepartureTime] = useState(defaultTime);
  const [loadWeight, setLoadWeight] = useState("");
  const [interval, setInterval] = useState<10 | 25 | 50>(10);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!showOriginDrop || origin.trim().length < 2) {
      setOriginSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(origin);
        setOriginSuggestions(res);
      } catch {
        setOriginSuggestions([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [origin, showOriginDrop]);

  useEffect(() => {
    if (!showDestDrop || destination.trim().length < 2) {
      setDestSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await searchLocations(destination);
        setDestSuggestions(res);
      } catch {
        setDestSuggestions([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [destination, showDestDrop]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!origin.trim() || !destination.trim()) {
      setValidationError("Both origin and destination are required.");
      return;
    }
    if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
      setValidationError("Origin and destination must be different.");
      return;
    }

    const numericWeight = Number(loadWeight);
    if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
      setValidationError("Truck load weight must be a positive number.");
      return;
    }

    const localIso = new Date(`${departureDate}T${departureTime}:00`).toISOString();

    onSubmit({
      origin: origin.trim(),
      destination: destination.trim(),
      origin_lat: originCoords?.lat ?? null,
      origin_lon: originCoords?.lon ?? null,
      destination_lat: destCoords?.lat ?? null,
      destination_lon: destCoords?.lon ?? null,
      departure_datetime: localIso,
      load_weight: numericWeight,
      checkpoint_interval: interval,
    });
  };

  const parsedWeight = Number(loadWeight);

  return (
    <form onSubmit={handleSubmit} className="brutal-card p-4 space-y-3.5">
      <div className="flex items-center justify-between border-b-[1.5px] border-[#18120E] pb-2.5">
        <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#18120E] flex items-center gap-2">
          <Navigation className="h-3.5 w-3.5 text-[#BA491B]" />
          CFG // Trip Parameters
        </h2>
        <span className="font-mono text-[11px] font-bold px-2 py-0.5 bg-[#FAF6EC] border border-[#18120E] text-[#1C5D3B]">
          {Number.isFinite(parsedWeight) && parsedWeight > 0
            ? formatWeight(parsedWeight)
            : "ENTER LOAD"}
        </span>
      </div>

      {/* Origin */}
      <div className="relative">
        <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
          01 / Origin Location
        </label>
        <div className="relative">
          <MapPin className="h-3.5 w-3.5 text-[#1C5D3B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={origin}
            onFocus={() => setShowOriginDrop(true)}
            onBlur={() => setTimeout(() => setShowOriginDrop(false), 180)}
            onChange={(e) => {
              setOrigin(e.target.value);
              setOriginCoords(null);
              setShowOriginDrop(true);
            }}
            placeholder="City, State or Address"
            className="w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] pl-8 pr-3 py-2 text-xs font-medium text-[#18120E] placeholder:text-[#8A7F6D] focus:outline-none focus:ring-2 focus:ring-[#BA491B]/30"
          />
        </div>
        {showOriginDrop && originSuggestions.length > 0 && (
          <ul className="absolute z-30 mt-1 w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[4px_4px_0_#18120E] max-h-44 overflow-y-auto">
            {originSuggestions.map((item, idx) => (
              <li key={`${item.lat}-${item.lon}-${idx}`}>
                <button
                  type="button"
                  onMouseDown={() => {
                    setOrigin(item.display_name);
                    setOriginCoords({ lat: item.lat, lon: item.lon });
                    setShowOriginDrop(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-[#18120E] hover:bg-[#BA491B] hover:text-[#FAF6EC] border-b border-[#18120E]/20 last:border-0 truncate"
                >
                  {item.display_name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Destination */}
      <div className="relative">
        <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
          02 / Destination Location
        </label>
        <div className="relative">
          <MapPin className="h-3.5 w-3.5 text-[#BA491B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={destination}
            onFocus={() => setShowDestDrop(true)}
            onBlur={() => setTimeout(() => setShowDestDrop(false), 180)}
            onChange={(e) => {
              setDestination(e.target.value);
              setDestCoords(null);
              setShowDestDrop(true);
            }}
            placeholder="City, State or Address"
            className="w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] pl-8 pr-3 py-2 text-xs font-medium text-[#18120E] placeholder:text-[#8A7F6D] focus:outline-none focus:ring-2 focus:ring-[#BA491B]/30"
          />
        </div>
        {showDestDrop && destSuggestions.length > 0 && (
          <ul className="absolute z-30 mt-1 w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[4px_4px_0_#18120E] max-h-44 overflow-y-auto">
            {destSuggestions.map((item, idx) => (
              <li key={`${item.lat}-${item.lon}-${idx}`}>
                <button
                  type="button"
                  onMouseDown={() => {
                    setDestination(item.display_name);
                    setDestCoords({ lat: item.lat, lon: item.lon });
                    setShowDestDrop(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-[#18120E] hover:bg-[#BA491B] hover:text-[#FAF6EC] border-b border-[#18120E]/20 last:border-0 truncate"
                >
                  {item.display_name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Departure Date & Time */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
            03 / Date
          </label>
          <div className="relative">
            <Calendar className="h-3.5 w-3.5 text-[#574D3F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] pl-8 pr-2 py-1.5 text-xs font-mono text-[#18120E] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
            04 / Time
          </label>
          <div className="relative">
            <Clock className="h-3.5 w-3.5 text-[#574D3F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] pl-8 pr-2 py-1.5 text-xs font-mono text-[#18120E] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Truck Load Weight & Checkpoint Interval */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1">
            05 / Load (lb)
          </label>
          <div className="relative">
            <Scale className="h-3.5 w-3.5 text-[#574D3F] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="number"
              min={1}
              max={250000}
              step={500}
              value={loadWeight}
              onChange={(e) => setLoadWeight(e.target.value)}
              placeholder="e.g. 35000"
              className="w-full bg-[#FAF6EC] border-[1.5px] border-[#18120E] pl-8 pr-2 py-1.5 text-xs font-mono font-bold text-[#18120E] placeholder:text-[#8A7F6D] placeholder:font-normal focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#574D3F] mb-1 flex items-center gap-1">
            <SlidersHorizontal className="h-3 w-3 text-[#574D3F]" />
            06 / Interval
          </label>
          <div className="grid grid-cols-3 gap-1 bg-[#FAF6EC] p-1 border-[1.5px] border-[#18120E]">
            {INTERVAL_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setInterval(opt)}
                className={`py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                  interval === opt
                    ? "bg-[#1C5D3B] text-[#FAF6EC]"
                    : "text-[#18120E] hover:bg-[#EBE3CF]"
                }`}
              >
                {opt}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {validationError && (
        <div className="bg-[#7F1D1D] text-[#FAF6EC] border-[1.5px] border-[#18120E] px-3 py-2 text-xs font-medium">
          {validationError}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="brutal-btn w-full py-3 px-4 font-mono font-bold text-xs tracking-[0.14em] uppercase flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{loadingStage || "ANALYZING..."}</span>
          </>
        ) : (
          <>
            <span>ANALYZE ROUTES</span>
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
};
