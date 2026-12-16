export type RiskLevel =
  | "Low"
  | "Moderate"
  | "High"
  | "Severe"
  | "No Travel"
  | "Unavailable";

export type NavSection =
  | "command-center"
  | "route-intelligence"
  | "weather-map"
  | "route-comparison"
  | "trip-analysis";

export interface GeoLocation {
  query?: string;
  display_name: string;
  lat: number;
  lon: number;
  type?: string;
}

export interface ForecastSnapshot {
  forecast_timestamp: string | null;
  forecast_available: boolean;
  wind_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  temperature_f: number | null;
  weather_condition: string;
  final_risk: RiskLevel;
  risk_score: number | null;
  explanation: string;
}

export interface Checkpoint {
  checkpoint_id: string;
  sequence: number;
  route_id: string;
  route_name: string;
  lat: number;
  lon: number;
  distance_from_origin_miles: number;
  segment_miles: number;
  eta_minutes: number;
  eta_iso: string;
  is_destination: boolean;
  load_weight_lb: number;
  forecast_available: boolean;
  forecast_timestamp: string | null;
  wind_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  temperature_f: number | null;
  weather_condition: string;
  original_wind_risk: RiskLevel;
  load_adjusted_wind_risk: RiskLevel;
  rain_risk: RiskLevel;
  snow_risk: RiskLevel;
  final_risk: RiskLevel;
  risk_score: number | null;
  load_override_applied: boolean;
  explanation: string;
  forecast_timeline?: Record<string, ForecastSnapshot>;
}

export interface RouteAnalytics {
  total_distance_miles: number;
  duration_minutes: number;
  low_risk_miles: number;
  moderate_risk_miles: number;
  high_risk_miles: number;
  severe_risk_miles: number;
  no_travel_miles: number;
  unavailable_miles: number;
  average_risk_score: number;
  checkpoint_count: number;
  affected_checkpoints: number;
  unavailable_checkpoints: number;
  has_no_travel: boolean;
}

export interface RouteOption {
  id: string;
  name: string;
  color: string;
  provider: string;
  rank: number;
  distance_miles: number;
  duration_minutes: number;
  geometry: [number, number][];
  analytics: RouteAnalytics;
  checkpoints: Checkpoint[];
}

export interface RouteRecommendation {
  recommended_route_id: string;
  recommended_route_name: string;
  headline: string;
  all_routes_no_travel: boolean;
  safe_to_travel: boolean;
  reasons: string[];
}

export interface DepartureOption {
  offset_hours: number;
  label: string;
  departure_iso: string;
  recommended_route_id: string;
  recommended_route_name: string;
  severe_risk_miles: number;
  high_risk_miles: number;
  no_travel_miles: number;
  average_risk_score: number;
  duration_minutes: number;
  has_no_travel: boolean;
  forecast_complete: boolean;
}

export interface DepartureIntelligence {
  options: DepartureOption[];
  best_offset_hours: number;
  advice: string;
}

export interface TripSummary {
  origin: GeoLocation;
  destination: GeoLocation;
  departure_datetime: string;
  load_weight_lb: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  requested_routes: number;
  available_routes: number;
  routing_limitation_note: string | null;
  forecast_slider_hours: number[];
}

export interface TripAnalysisResponse {
  trip_id: string;
  trip_summary: TripSummary;
  routes: RouteOption[];
  recommended_route: RouteRecommendation;
  comparison: {
    routes: (RouteAnalytics & {
      id: string;
      name: string;
      color: string;
      rank: number;
    })[];
    recommended_route_id: string;
    all_routes_no_travel: boolean;
  };
  weather_checkpoints: Checkpoint[];
  departure_intelligence: DepartureIntelligence;
}

export interface TripAnalyzePayload {
  origin: string;
  destination: string;
  origin_lat?: number | null;
  origin_lon?: number | null;
  destination_lat?: number | null;
  destination_lon?: number | null;
  departure_datetime: string;
  load_weight: number;
  checkpoint_interval: 10 | 25 | 50;
}

export interface HealthStatus {
  status: string;
  service: string;
  weather_api: {
    connected: boolean;
    provider: string;
  };
}
