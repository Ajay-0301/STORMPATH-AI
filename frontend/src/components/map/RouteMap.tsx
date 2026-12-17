import React, { useEffect, useMemo, useState } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import { CloudRain, Flame, Globe, Layers, Maximize2 } from "lucide-react";
import type {
  Checkpoint,
  GeoLocation,
  RouteOption,
} from "../../types/stormpath";
import {
  RISK_COLORS,
  formatDuration,
  formatTimestamp,
  formatWeight,
  getCheckpointAtOffset,
} from "../../utils/risk";

const RAINVIEWER_API_URL =
  import.meta.env.VITE_RAINVIEWER_API_URL ||
  "https://api.rainviewer.com/public/weather-maps.json";
const RAINVIEWER_TILE_URL =
  import.meta.env.VITE_RAINVIEWER_TILE_URL ||
  "https://tilecache.rainviewer.com";
const GOOGLE_ROAD_TILE_URL =
  import.meta.env.VITE_GOOGLE_ROAD_TILE_URL ||
  "https://mt1.google.com/vt";
const GOOGLE_HYBRID_TILE_URL =
  import.meta.env.VITE_GOOGLE_HYBRID_TILE_URL ||
  "https://mt1.google.com/vt";
const GOOGLE_TERRAIN_TILE_URL =
  import.meta.env.VITE_GOOGLE_TERRAIN_TILE_URL ||
  "https://mt1.google.com/vt";
const OSM_TILE_URL =
  import.meta.env.VITE_OSM_TILE_URL ||
  "https://tile.openstreetmap.org";
const MAP_DEFAULT_LAT = Number(import.meta.env.VITE_MAP_DEFAULT_LAT || "39.7392");
const MAP_DEFAULT_LON = Number(import.meta.env.VITE_MAP_DEFAULT_LON || "-104.9903");
const MAP_DEFAULT_ZOOM = Number(import.meta.env.VITE_MAP_DEFAULT_ZOOM || "6");

interface RouteMapProps {
  origin?: GeoLocation | null;
  destination?: GeoLocation | null;
  routes: RouteOption[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string | null) => void;
  forecastOffsetHours: number;
  highlightedCheckpointId: string | null;
  heightClass?: string;
}

const FitBoundsController: React.FC<{
  routes: RouteOption[];
  selectedRouteId: string | null;
  fitTrigger: number;
}> = ({ routes, selectedRouteId, fitTrigger }) => {
  const map = useMap();

  useEffect(() => {
    const targetRoutes = selectedRouteId
      ? routes.filter((r) => r.id === selectedRouteId)
      : routes;

    const allPoints: [number, number][] = [];
    for (const r of targetRoutes) {
      for (const pt of r.geometry) {
        allPoints.push(pt);
      }
    }
    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [map, routes, selectedRouteId, fitTrigger]);

  return null;
};

const PanToCheckpoint: React.FC<{
  checkpoint: Checkpoint | null;
}> = ({ checkpoint }) => {
  const map = useMap();
  useEffect(() => {
    if (checkpoint) {
      map.flyTo([checkpoint.lat, checkpoint.lon], Math.max(map.getZoom(), 9), {
        duration: 0.6,
      });
    }
  }, [map, checkpoint]);
  return null;
};

export const RouteMap: React.FC<RouteMapProps> = ({
  origin,
  destination,
  routes,
  selectedRouteId,
  onSelectRoute,
  forecastOffsetHours,
  highlightedCheckpointId,
  heightClass = "h-[460px]",
}) => {
  const [visibleRouteIds, setVisibleRouteIds] = useState<
    Record<string, boolean>
  >({
    route_a: true,
    route_b: true,
    route_c: true,
  });
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showRadar, setShowRadar] = useState(false);
  const [radarPath, setRadarPath] = useState<string | null>(null);
  const [onlySelectedCheckpoints, setOnlySelectedCheckpoints] = useState(false);
  const [mapStyle, setMapStyle] = useState<
    "google_road" | "google_hybrid" | "google_terrain" | "osm"
  >("google_road");
  const [fitTrigger, setFitTrigger] = useState(0);

  useEffect(() => {
    fetch(RAINVIEWER_API_URL)
      .then((r) => r.json())
      .then((data) => {
        const past = data?.radar?.past;
        if (Array.isArray(past) && past.length > 0) {
          setRadarPath(past[past.length - 1].path);
        }
      })
      .catch(() => setRadarPath(null));
  }, []);

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const r of routes) {
      next[r.id] = true;
    }
    setVisibleRouteIds(next);
    setFitTrigger((n) => n + 1);
  }, [routes]);

  const toggleRouteVisibility = (id: string) => {
    setVisibleRouteIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const displayedCheckpoints = useMemo(() => {
    const list: Checkpoint[] = [];
    for (const r of routes) {
      if (!visibleRouteIds[r.id]) continue;
      if (
        onlySelectedCheckpoints &&
        selectedRouteId &&
        r.id !== selectedRouteId
      ) {
        continue;
      }
      for (const cp of r.checkpoints) {
        list.push(getCheckpointAtOffset(cp, forecastOffsetHours));
      }
    }
    return list;
  }, [
    routes,
    visibleRouteIds,
    onlySelectedCheckpoints,
    selectedRouteId,
    forecastOffsetHours,
  ]);

  const highlightedCheckpoint = useMemo(
    () =>
      displayedCheckpoints.find(
        (c) => c.checkpoint_id === highlightedCheckpointId
      ) || null,
    [displayedCheckpoints, highlightedCheckpointId]
  );

  const defaultCenter: [number, number] = origin
    ? [origin.lat, origin.lon]
    : [MAP_DEFAULT_LAT, MAP_DEFAULT_LON];

  return (
    <div className="brutal-card-light overflow-hidden">
      {/* Top Map Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b-[1.5px] border-[#18120E] bg-[#EBE3CF]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#18120E] mr-1 flex items-center gap-1">
            <Layers className="h-3.5 w-3.5 text-[#BA491B]" />
            CORRIDORS:
          </span>
          {routes.map((r) => {
            const visible = visibleRouteIds[r.id] ?? true;
            const selected = selectedRouteId === r.id;
            return (
              <div
                key={r.id}
                className="flex items-center border-[1.5px] border-[#18120E] bg-[#FAF6EC]"
              >
                <button
                  type="button"
                  onClick={() => onSelectRoute(selected ? null : r.id)}
                  className={`px-2 py-1 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#18120E] text-[#FAF6EC]"
                      : "bg-[#FAF6EC] text-[#18120E] hover:bg-[#EBE3CF]"
                  }`}
                  title="Click to focus this route"
                >
                  <span
                    className="h-2.5 w-2.5 border border-[#18120E]"
                    style={{ backgroundColor: r.color }}
                  />
                  {r.name}
                  <span className="font-mono text-[10px] opacity-75">
                    {r.distance_miles.toFixed(0)}mi
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleRouteVisibility(r.id)}
                  className={`px-1.5 py-1 font-mono text-[10px] font-bold border-l-[1.5px] border-[#18120E] cursor-pointer ${
                    visible
                      ? "bg-[#1C5D3B] text-[#FAF6EC]"
                      : "bg-[#DFD5BC] text-[#574D3F]"
                  }`}
                  title="Toggle route visibility"
                >
                  {visible ? "ON" : "OFF"}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Map Basemap Switcher */}
          <div className="flex items-center border-[1.5px] border-[#18120E] bg-[#FAF6EC]">
            <span className="px-1.5 py-1 text-[#BA491B] border-r border-[#18120E]/20">
              <Globe className="h-3.5 w-3.5" />
            </span>
            {(
              [
                ["google_road", "Google Map"],
                ["google_hybrid", "Satellite"],
                ["google_terrain", "Terrain"],
                ["osm", "OSM"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMapStyle(id)}
                className={`px-2 py-1 font-mono text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                  mapStyle === id
                    ? "bg-[#18120E] text-[#FAF6EC]"
                    : "text-[#18120E] hover:bg-[#EBE3CF]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {selectedRouteId && (
            <button
              type="button"
              onClick={() => setOnlySelectedCheckpoints((v) => !v)}
              className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] cursor-pointer ${
                onlySelectedCheckpoints
                  ? "bg-[#18120E] text-[#FAF6EC]"
                  : "bg-[#FAF6EC] text-[#18120E]"
              }`}
            >
              Selected CPs Only
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] flex items-center gap-1.5 cursor-pointer ${
              showHeatmap
                ? "bg-[#BA491B] text-[#FAF6EC]"
                : "bg-[#FAF6EC] text-[#574D3F]"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Heatmap {showHeatmap ? "ON" : "OFF"}
          </button>

          {radarPath && (
            <button
              type="button"
              onClick={() => setShowRadar((v) => !v)}
              className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] flex items-center gap-1.5 cursor-pointer ${
                showRadar
                  ? "bg-[#1C5D3B] text-[#FAF6EC]"
                  : "bg-[#FAF6EC] text-[#18120E]"
              }`}
              title="Toggle live RainViewer precipitation radar"
            >
              <CloudRain className="h-3.5 w-3.5" />
              Radar {showRadar ? "ON" : "OFF"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setFitTrigger((n) => n + 1)}
            className="px-2.5 py-1 font-mono text-[10px] font-bold uppercase bg-[#FAF6EC] border-[1.5px] border-[#18120E] text-[#18120E] hover:bg-[#18120E] hover:text-[#FAF6EC] flex items-center gap-1 cursor-pointer"
            title="Fit map to visible routes"
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>
        </div>
      </div>

      {/* Leaflet Map */}
      <div className={`w-full ${heightClass} relative`}>
        <MapContainer
          center={defaultCenter}
          zoom={MAP_DEFAULT_ZOOM}
          className="w-full h-full z-0"
          zoomControl={true}
        >
          {mapStyle === "google_road" && (
            <TileLayer
              attribution="&copy; Google Maps"
              url={`${GOOGLE_ROAD_TILE_URL}/lyrs=m&x={x}&y={y}&z={z}`}
              maxZoom={20}
            />
          )}
          {mapStyle === "google_hybrid" && (
            <TileLayer
              attribution="&copy; Google Maps Satellite"
              url={`${GOOGLE_HYBRID_TILE_URL}/lyrs=y&x={x}&y={y}&z={z}`}
              maxZoom={20}
            />
          )}
          {mapStyle === "google_terrain" && (
            <TileLayer
              attribution="&copy; Google Maps Terrain"
              url={`${GOOGLE_TERRAIN_TILE_URL}/lyrs=p&x={x}&y={y}&z={z}`}
              maxZoom={20}
            />
          )}
          {mapStyle === "osm" && (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url={`${OSM_TILE_URL}/{z}/{x}/{y}.png`}
            />
          )}
          {showRadar && radarPath && (
            <TileLayer
              attribution="Radar &copy; RainViewer"
              url={`${RAINVIEWER_TILE_URL}${radarPath}/256/{z}/{x}/{y}/2/1_1.png`}
              opacity={0.55}
              zIndex={250}
            />
          )}

          <FitBoundsController
            routes={routes}
            selectedRouteId={selectedRouteId}
            fitTrigger={fitTrigger}
          />
          <PanToCheckpoint checkpoint={highlightedCheckpoint} />

          {/* Weather Corridor Heatmap Layer */}
          {showHeatmap &&
            displayedCheckpoints.map((cp) => {
              const riskColor = RISK_COLORS[cp.final_risk]?.hex || "#6b6254";
              const score = cp.risk_score || 1;
              const radiusMeters = 14000 + score * 5500;
              return (
                <Circle
                  key={`heat-${cp.checkpoint_id}`}
                  center={[cp.lat, cp.lon]}
                  radius={radiusMeters}
                  pathOptions={{
                    stroke: false,
                    fillColor: riskColor,
                    fillOpacity: cp.forecast_available
                      ? 0.16 + score * 0.05
                      : 0.08,
                  }}
                />
              );
            })}

          {/* Route Polylines */}
          {routes.map((r) => {
            if (!visibleRouteIds[r.id]) return null;
            const isSelected = selectedRouteId === r.id;
            const dimmed = selectedRouteId !== null && !isSelected;
            return (
              <Polyline
                key={r.id}
                positions={r.geometry}
                pathOptions={{
                  color: r.color,
                  weight: isSelected ? 6 : dimmed ? 3 : 4.5,
                  opacity: dimmed ? 0.35 : 0.92,
                }}
                eventHandlers={{
                  click: () => onSelectRoute(isSelected ? null : r.id),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[160px] text-[#18120E]">
                    <div className="font-display text-sm">{r.name}</div>
                    <div className="font-mono text-[11px]">
                      Distance: {r.distance_miles.toFixed(1)} mi
                    </div>
                    <div className="font-mono text-[11px]">
                      Duration: {formatDuration(r.duration_minutes)}
                    </div>
                    <div className="font-mono text-[11px]">
                      Avg Risk: {r.analytics.average_risk_score.toFixed(2)}
                    </div>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

          {/* Origin Marker */}
          {origin && (
            <CircleMarker
              center={[origin.lat, origin.lon]}
              radius={8}
              pathOptions={{
                color: "#18120E",
                weight: 2,
                fillColor: "#1C5D3B",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <div className="text-xs text-[#18120E]">
                  <div className="font-mono text-[10px] font-bold uppercase text-[#1C5D3B]">
                    ORIGIN
                  </div>
                  <div className="font-semibold">{origin.display_name}</div>
                </div>
              </Popup>
            </CircleMarker>
          )}

          {/* Destination Marker */}
          {destination && (
            <CircleMarker
              center={[destination.lat, destination.lon]}
              radius={8}
              pathOptions={{
                color: "#18120E",
                weight: 2,
                fillColor: "#BA491B",
                fillOpacity: 1,
              }}
            >
              <Popup>
                <div className="text-xs text-[#18120E]">
                  <div className="font-mono text-[10px] font-bold uppercase text-[#BA491B]">
                    DESTINATION
                  </div>
                  <div className="font-semibold">{destination.display_name}</div>
                </div>
              </Popup>
            </CircleMarker>
          )}

          {/* Weather Checkpoint Markers */}
          {displayedCheckpoints.map((cp) => {
            const color = RISK_COLORS[cp.final_risk]?.hex || "#6b6254";
            const isHighlighted = cp.checkpoint_id === highlightedCheckpointId;
            return (
              <CircleMarker
                key={cp.checkpoint_id}
                center={[cp.lat, cp.lon]}
                radius={isHighlighted ? 9 : 6}
                pathOptions={{
                  color: "#18120E",
                  weight: isHighlighted ? 3 : 1.5,
                  fillColor: color,
                  fillOpacity: 0.95,
                }}
              >
                <Popup maxWidth={320}>
                  <div className="text-xs space-y-1.5 min-w-[240px] text-[#18120E]">
                    <div className="flex items-center justify-between border-b-[1.5px] border-[#18120E] pb-1">
                      <span className="font-mono font-bold text-[#BA491B]">
                        {cp.checkpoint_id}
                      </span>
                      <span
                        className="px-2 py-0.5 font-mono text-[10px] font-bold uppercase border border-[#18120E]"
                        style={{
                          backgroundColor: color,
                          color: "#FAF6EC",
                        }}
                      >
                        {cp.final_risk}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                      <span className="text-[#574D3F]">Route:</span>
                      <span className="font-bold">{cp.route_name}</span>

                      <span className="text-[#574D3F]">Distance:</span>
                      <span className="font-mono">
                        {cp.distance_from_origin_miles.toFixed(1)} mi
                      </span>

                      <span className="text-[#574D3F]">Coords:</span>
                      <span className="font-mono">
                        {cp.lat.toFixed(3)}, {cp.lon.toFixed(3)}
                      </span>

                      <span className="text-[#574D3F]">Est. Arrival:</span>
                      <span>{formatTimestamp(cp.eta_iso)}</span>

                      <span className="text-[#574D3F]">Wind Speed:</span>
                      <span className="font-mono">
                        {cp.wind_mph !== null
                          ? `${cp.wind_mph.toFixed(1)} mph`
                          : "N/A"}{" "}
                        ({cp.load_adjusted_wind_risk})
                      </span>

                      <span className="text-[#574D3F]">Rain:</span>
                      <span className="font-mono">
                        {cp.rain_in_hr !== null
                          ? `${cp.rain_in_hr.toFixed(2)} in/hr`
                          : "N/A"}{" "}
                        ({cp.rain_risk})
                      </span>

                      <span className="text-[#574D3F]">Snow:</span>
                      <span className="font-mono">
                        {cp.snow_in_hr !== null
                          ? `${cp.snow_in_hr.toFixed(2)} in/hr`
                          : "N/A"}{" "}
                        ({cp.snow_risk})
                      </span>

                      <span className="text-[#574D3F]">Truck Load:</span>
                      <span className="font-mono">
                        {formatWeight(cp.load_weight_lb)}
                      </span>
                    </div>

                    <div className="pt-1 border-t border-[#18120E]/30 font-editorial italic text-sm text-[#18120E] leading-snug">
                      {cp.explanation}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        {/* Empty State Overlay */}
        {routes.length === 0 && (
          <div className="absolute inset-0 z-[400] pointer-events-none flex items-center justify-center bg-[#F4EFE3]/55">
            <div className="brutal-card-light px-6 py-5 text-center max-w-sm">
              <div className="font-display text-base text-[#18120E]">
                Corridor Intelligence Ready
              </div>
              <p className="font-editorial italic text-base text-[#574D3F] mt-1">
                Enter an origin, destination, departure time &amp; truck load to compute alternative routes and ETA weather checkpoints.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
