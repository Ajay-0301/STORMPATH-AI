"""Geocoding, alternative route retrieval, and checkpoint generation services."""

import hashlib
import math
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings
from django.core.cache import cache

EARTH_RADIUS_MILES = 3958.7613
METERS_TO_MILES = 0.000621371192

ROUTE_META = [
    {"id": "route_a", "name": "Route A", "color": "#3b82f6"},
    {"id": "route_b", "name": "Route B", "color": "#a855f7"},
    {"id": "route_c", "name": "Route C", "color": "#06b6d4"},
]


class RoutingServiceError(Exception):
    """Raised when geocoding or routing fails."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def haversine_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two (lat, lon) points in miles."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_MILES * c


def _cache_key(prefix: str, value: str) -> str:
    digest = hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()[:24]
    return f"stormpath:{prefix}:{digest}"


def autocomplete_locations(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    """Search Open-Meteo's geocoding API for location autocomplete suggestions."""
    cleaned = (query or "").strip()
    if len(cleaned) < 2:
        return []

    key = _cache_key("geocoding", f"{cleaned}:{limit}")
    cached = cache.get(key)
    if cached is not None:
        return cached

    url = settings.GEOCODING_API_URL
    params = {
        "name": cleaned,
        "count": limit,
        "language": "en",
        "format": "json",
    }

    try:
        resp = requests.get(
            url,
            params=params,
            timeout=settings.API_TIMEOUT_SECONDS,
        )
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as exc:
        raise RoutingServiceError(
            f"Location search service unavailable: {exc}", status_code=503
        ) from exc

    if not isinstance(data, dict):
        raise RoutingServiceError(
            "Location search service returned an invalid response.", status_code=502
        )
    if data.get("error"):
        raise RoutingServiceError(
            f"Location search service error: {data.get('reason', 'unknown error')}",
            status_code=502,
        )

    raw_results = data.get("results") or []
    results = []
    for item in raw_results:
        if "latitude" not in item or "longitude" not in item:
            continue
        display_name = ", ".join(
            part
            for part in dict.fromkeys(
                (
                    item.get("name"),
                    item.get("admin2"),
                    item.get("admin1"),
                    item.get("country"),
                )
            )
            if part
        )
        results.append(
            {
                "display_name": display_name or cleaned,
                "lat": float(item["latitude"]),
                "lon": float(item["longitude"]),
                "type": item.get("feature_code", "place"),
            }
        )
    cache.set(
        key,
        results,
        timeout=settings.GEOCODING_CACHE_TTL_SECONDS,
    )
    return results


def geocode_location(query: str) -> Dict[str, Any]:
    """Geocode a single location string to latitude and longitude."""
    results = autocomplete_locations(query, limit=1)
    if not results:
        raise RoutingServiceError(
            f"Could not geocode location '{query}'. Please select a valid place name.",
            status_code=400,
        )
    top = results[0]
    return {
        "query": query,
        "display_name": top["display_name"],
        "lat": top["lat"],
        "lon": top["lon"],
    }


def _fetch_ors_routes(
    origin: Dict[str, float], destination: Dict[str, float]
) -> List[Dict[str, Any]]:
    """Fetch up to 3 alternative routes from OpenRouteService."""
    url = settings.ORS_DIRECTIONS_URL
    headers = {
        "Authorization": settings.ORS_API_KEY,
        "Content-Type": "application/json",
    }
    payload = {
        "coordinates": [
            [origin["lon"], origin["lat"]],
            [destination["lon"], destination["lat"]],
        ],
        "alternative_routes": {
            "target_count": 3,
            "share_factor": 0.6,
            "weight_factor": 1.6,
        },
        "instructions": False,
    }

    resp = requests.post(
        url,
        json=payload,
        headers=headers,
        timeout=settings.API_TIMEOUT_SECONDS,
    )
    resp.raise_for_status()
    data = resp.json()
    features = data.get("features", [])
    routes: List[Dict[str, Any]] = []
    for idx, feature in enumerate(features[:3]):
        props = feature.get("properties", {})
        summary = props.get("summary", {})
        coords_lon_lat = feature.get("geometry", {}).get("coordinates", [])
        coords_lat_lon = [[c[1], c[0]] for c in coords_lon_lat]
        meta = ROUTE_META[idx]
        routes.append(
            {
                "id": meta["id"],
                "name": meta["name"],
                "color": meta["color"],
                "distance_miles": round(
                    float(summary.get("distance", 0.0)) * METERS_TO_MILES, 2
                ),
                "duration_minutes": round(float(summary.get("duration", 0.0)) / 60.0, 1),
                "geometry": coords_lat_lon,
                "provider": "OpenRouteService",
            }
        )
    return routes


def _fetch_osrm_routes(
    origin: Dict[str, float], destination: Dict[str, float]
) -> List[Dict[str, Any]]:
    """Fetch up to 3 real alternative driving routes from OSRM."""
    coords_str = (
        f"{origin['lon']},{origin['lat']};{destination['lon']},{destination['lat']}"
    )
    url = f"{settings.OSRM_ROUTE_URL}/{coords_str}"
    params = {
        "alternatives": "3",
        "overview": "full",
        "geometries": "geojson",
        "steps": "false",
    }
    headers = {"User-Agent": settings.ROUTING_USER_AGENT}

    resp = requests.get(
        url,
        params=params,
        headers=headers,
        timeout=settings.API_TIMEOUT_SECONDS,
    )
    resp.raise_for_status()
    data = resp.json()
    if data.get("code") != "Ok":
        raise RoutingServiceError(
            f"Routing API returned error: {data.get('message', data.get('code'))}",
            status_code=400,
        )

    raw_routes = data.get("routes", [])
    routes: List[Dict[str, Any]] = []
    for idx, raw in enumerate(raw_routes[:3]):
        coords_lon_lat = raw.get("geometry", {}).get("coordinates", [])
        coords_lat_lon = [[c[1], c[0]] for c in coords_lon_lat]
        meta = ROUTE_META[idx]
        routes.append(
            {
                "id": meta["id"],
                "name": meta["name"],
                "color": meta["color"],
                "distance_miles": round(
                    float(raw.get("distance", 0.0)) * METERS_TO_MILES, 2
                ),
                "duration_minutes": round(float(raw.get("duration", 0.0)) / 60.0, 1),
                "geometry": coords_lat_lon,
                "provider": "OSRM",
            }
        )
    return routes


def fetch_alternative_routes(
    origin: Dict[str, float], destination: Dict[str, float]
) -> Dict[str, Any]:
    """
    Retrieve up to 3 real alternative routes between origin and destination.
    Never fabricates fake alternative routes.
    """
    cache_id = (
        f"{origin['lat']:.4f},{origin['lon']:.4f}->"
        f"{destination['lat']:.4f},{destination['lon']:.4f}"
    )
    key = _cache_key("routes", cache_id)
    cached = cache.get(key)
    if cached is not None:
        return cached

    routes: List[Dict[str, Any]] = []
    provider_note: Optional[str] = None

    if settings.ORS_API_KEY:
        try:
            routes = _fetch_ors_routes(origin, destination)
        except requests.RequestException:
            routes = []

    if not routes:
        try:
            routes = _fetch_osrm_routes(origin, destination)
        except requests.RequestException as exc:
            raise RoutingServiceError(
                f"Routing service unavailable: {exc}", status_code=503
            ) from exc

    if not routes:
        raise RoutingServiceError(
            "No drivable routes found between the selected origin and destination.",
            status_code=404,
        )

    limitation_note = provider_note
    if len(routes) < 3:
        msg = (
            f"The routing provider returned {len(routes)} real alternative "
            f"route{'s' if len(routes) != 1 else ''} for this corridor (3 requested)."
        )
        limitation_note = f"{limitation_note} {msg}".strip() if limitation_note else msg

    result = {
        "routes": routes,
        "requested_count": 3,
        "available_count": len(routes),
        "limitation_note": limitation_note,
    }
    cache.set(key, result, timeout=settings.ROUTE_CACHE_TTL_SECONDS)
    return result


def generate_checkpoints(
    route_id: str,
    route_name: str,
    coordinates_lat_lon: List[List[float]],
    total_distance_miles: float,
    total_duration_minutes: float,
    departure_dt: datetime,
    interval_miles: float,
) -> List[Dict[str, Any]]:
    """
    Sample checkpoints along a route polyline at the specified mile interval,
    interpolating coordinates and computing cumulative ETA for each checkpoint.
    """
    if not coordinates_lat_lon or len(coordinates_lat_lon) < 2:
        return []

    # Build cumulative distance profile along polyline vertices
    cum_distances: List[float] = [0.0]
    for i in range(1, len(coordinates_lat_lon)):
        prev_lat, prev_lon = coordinates_lat_lon[i - 1]
        cur_lat, cur_lon = coordinates_lat_lon[i]
        seg = haversine_miles(prev_lat, prev_lon, cur_lat, cur_lon)
        cum_distances.append(cum_distances[-1] + seg)

    geom_total_miles = cum_distances[-1]
    effective_total_miles = (
        total_distance_miles if total_distance_miles > 0 else geom_total_miles
    )
    if geom_total_miles <= 0:
        return []

    # Scale factor aligns Haversine polyline length to exact road-network distance
    scale = effective_total_miles / geom_total_miles

    target_distances: List[float] = []
    d = float(interval_miles)
    while d < effective_total_miles - 0.25:
        target_distances.append(round(d, 2))
        d += float(interval_miles)
    target_distances.append(round(effective_total_miles, 2))

    checkpoints: List[Dict[str, Any]] = []
    prev_target = 0.0
    seg_idx = 0

    for idx, target_mile in enumerate(target_distances, start=1):
        geom_target = target_mile / scale
        while (
            seg_idx < len(cum_distances) - 2
            and cum_distances[seg_idx + 1] < geom_target
        ):
            seg_idx += 1

        d0 = cum_distances[seg_idx]
        d1 = cum_distances[seg_idx + 1]
        lat0, lon0 = coordinates_lat_lon[seg_idx]
        lat1, lon1 = coordinates_lat_lon[seg_idx + 1]

        if d1 > d0:
            t = max(0.0, min(1.0, (geom_target - d0) / (d1 - d0)))
        else:
            t = 0.0

        interp_lat = lat0 + t * (lat1 - lat0)
        interp_lon = lon0 + t * (lon1 - lon0)

        segment_miles = round(target_mile - prev_target, 2)
        prev_target = target_mile

        fraction = (
            target_mile / effective_total_miles if effective_total_miles > 0 else 0.0
        )
        eta_minutes = round(total_duration_minutes * fraction, 1)
        eta_dt = departure_dt + timedelta(minutes=eta_minutes)

        checkpoints.append(
            {
                "checkpoint_id": f"{route_id.upper()}-CP{idx:02d}",
                "sequence": idx,
                "route_id": route_id,
                "route_name": route_name,
                "lat": round(interp_lat, 5),
                "lon": round(interp_lon, 5),
                "distance_from_origin_miles": round(target_mile, 2),
                "segment_miles": segment_miles,
                "eta_minutes": eta_minutes,
                "eta_iso": eta_dt.isoformat(),
                "is_destination": idx == len(target_distances),
            }
        )

    return checkpoints
