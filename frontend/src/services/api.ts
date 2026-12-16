import type {
  GeoLocation,
  HealthStatus,
  TripAnalysisResponse,
  TripAnalyzePayload,
} from "../types/stormpath";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error ||
      (data?.details ? JSON.stringify(data.details) : `HTTP ${res.status}`);
    throw new Error(msg);
  }
  return data as T;
}

export function fetchHealthStatus(): Promise<HealthStatus> {
  return requestJson<HealthStatus>("/api/health/");
}

export async function searchLocations(query: string): Promise<GeoLocation[]> {
  if (query.trim().length < 2) return [];
  const params = new URLSearchParams({ q: query.trim() });
  const data = await requestJson<{ results: GeoLocation[] }>(
    `/api/routing/geocode/?${params.toString()}`
  );
  return data.results || [];
}

export function analyzeTrip(
  payload: TripAnalyzePayload
): Promise<TripAnalysisResponse> {
  return requestJson<TripAnalysisResponse>("/api/trips/analyze/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
