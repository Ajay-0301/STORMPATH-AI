"""Trip analysis orchestration, 48h forecast snapshots, and departure time intelligence."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from risk_engine.calculator import evaluate_checkpoint_risk
from risk_engine.route_analyzer import analyze_route_risk, rank_routes
from routing.services import (
    fetch_alternative_routes,
    generate_checkpoints,
    geocode_location,
)
from weather.services import (
    extract_weather_at_timestamp,
    fetch_forecasts_for_coordinates,
)

from .models import TripAnalysis

FORECAST_SLIDER_HOURS = [0, 3, 6, 12, 18, 24, 30, 36, 42, 48]
DEPARTURE_OFFSETS_HOURS = [0, 3, 6, 12]


def _evaluate_checkpoints_at_offset(
    base_checkpoints: List[Dict[str, Any]],
    forecasts: Dict[Tuple[float, float], Optional[Dict[str, Any]]],
    load_weight: float,
    offset_hours: int = 0,
    include_timeline: bool = False,
) -> List[Dict[str, Any]]:
    """Evaluate weather and risk for a list of checkpoints at a time offset."""
    evaluated: List[Dict[str, Any]] = []
    for cp in base_checkpoints:
        coord = (round(cp["lat"], 4), round(cp["lon"], 4))
        raw_forecast = forecasts.get(coord)
        base_eta = datetime.fromisoformat(cp["eta_iso"])
        target_dt = base_eta + timedelta(hours=offset_hours)

        wx = extract_weather_at_timestamp(raw_forecast, target_dt)
        risk = evaluate_checkpoint_risk(
            wind_mph=wx["wind_mph"],
            rain_in_hr=wx["rain_in_hr"],
            snow_in_hr=wx["snow_in_hr"],
            load_weight_lb=load_weight,
            forecast_available=wx["forecast_available"],
        )

        cp_data: Dict[str, Any] = {
            **cp,
            "eta_iso": target_dt.isoformat(),
            "load_weight_lb": load_weight,
            **wx,
            **risk,
        }

        if include_timeline:
            timeline: Dict[str, Dict[str, Any]] = {}
            for h in FORECAST_SLIDER_HOURS:
                snap_dt = base_eta + timedelta(hours=h)
                snap_wx = extract_weather_at_timestamp(raw_forecast, snap_dt)
                snap_risk = evaluate_checkpoint_risk(
                    wind_mph=snap_wx["wind_mph"],
                    rain_in_hr=snap_wx["rain_in_hr"],
                    snow_in_hr=snap_wx["snow_in_hr"],
                    load_weight_lb=load_weight,
                    forecast_available=snap_wx["forecast_available"],
                )
                timeline[str(h)] = {
                    "forecast_timestamp": snap_wx["forecast_timestamp"],
                    "forecast_available": snap_wx["forecast_available"],
                    "wind_mph": snap_wx["wind_mph"],
                    "rain_in_hr": snap_wx["rain_in_hr"],
                    "snow_in_hr": snap_wx["snow_in_hr"],
                    "temperature_f": snap_wx["temperature_f"],
                    "weather_condition": snap_wx["weather_condition"],
                    "final_risk": snap_risk["final_risk"],
                    "risk_score": snap_risk["risk_score"],
                    "explanation": snap_risk["explanation"],
                }
            cp_data["forecast_timeline"] = timeline

        evaluated.append(cp_data)
    return evaluated


def _compute_departure_intelligence(
    raw_routes_with_cps: List[Dict[str, Any]],
    forecasts: Dict[Tuple[float, float], Optional[Dict[str, Any]]],
    departure_dt: datetime,
    load_weight: float,
) -> Dict[str, Any]:
    """
    Compare current departure vs +3h, +6h, +12h using already-fetched forecast data.
    """
    options: List[Dict[str, Any]] = []

    for offset_h in DEPARTURE_OFFSETS_HOURS:
        shifted_dep = departure_dt + timedelta(hours=offset_h)
        candidate_routes: List[Dict[str, Any]] = []
        any_unavailable = False

        for r in raw_routes_with_cps:
            cps = _evaluate_checkpoints_at_offset(
                r["base_checkpoints"],
                forecasts,
                load_weight=load_weight,
                offset_hours=offset_h,
                include_timeline=False,
            )
            analytics = analyze_route_risk(
                checkpoints=cps,
                total_distance_miles=r["distance_miles"],
                duration_minutes=r["duration_minutes"],
            )
            if analytics["unavailable_checkpoints"] > 0:
                any_unavailable = True
            candidate_routes.append(
                {
                    "id": r["id"],
                    "name": r["name"],
                    "analytics": analytics,
                }
            )

        ranked = rank_routes(candidate_routes)
        best = ranked["ranked_routes"][0]
        best_a = best["analytics"]

        options.append(
            {
                "offset_hours": offset_h,
                "label": "Current Departure" if offset_h == 0 else f"+{offset_h} Hours",
                "departure_iso": shifted_dep.isoformat(),
                "recommended_route_id": best["id"],
                "recommended_route_name": best["name"],
                "severe_risk_miles": best_a["severe_risk_miles"],
                "high_risk_miles": best_a["high_risk_miles"],
                "no_travel_miles": best_a["no_travel_miles"],
                "average_risk_score": best_a["average_risk_score"],
                "duration_minutes": best_a["duration_minutes"],
                "has_no_travel": best_a["has_no_travel"],
                "forecast_complete": not any_unavailable,
            }
        )

    baseline = options[0]
    best_option = min(
        [o for o in options if o["forecast_complete"]] or options,
        key=lambda o: (
            o["no_travel_miles"],
            o["severe_risk_miles"],
            o["high_risk_miles"],
            o["average_risk_score"],
            o["offset_hours"],
        ),
    )

    if not best_option["forecast_complete"]:
        advice = (
            "Extended forecast data is incomplete for some departure windows; "
            "comparison is limited to available hourly slots."
        )
    elif best_option["offset_hours"] == 0:
        advice = (
            "Current departure window offers the lowest weather risk exposure "
            "across available 12-hour forecast options."
        )
    else:
        sev_saved = round(
            baseline["severe_risk_miles"] - best_option["severe_risk_miles"], 1
        )
        high_saved = round(
            baseline["high_risk_miles"] - best_option["high_risk_miles"], 1
        )
        if baseline["has_no_travel"] and not best_option["has_no_travel"]:
            advice = (
                f"Delaying departure by +{best_option['offset_hours']} hours eliminates "
                f"No-Travel conditions on {best_option['recommended_route_name']}."
            )
        elif sev_saved > 0 or high_saved > 0:
            advice = (
                f"Delaying departure by +{best_option['offset_hours']} hours reduces "
                f"Severe exposure by {max(0.0, sev_saved):.1f} mi and High exposure by "
                f"{max(0.0, high_saved):.1f} mi."
            )
        else:
            advice = (
                f"Departing at +{best_option['offset_hours']} hours slightly improves "
                f"average corridor conditions (score {best_option['average_risk_score']:.2f} "
                f"vs {baseline['average_risk_score']:.2f})."
            )

    return {
        "options": options,
        "best_offset_hours": best_option["offset_hours"],
        "advice": advice,
    }


def run_trip_analysis(validated_data: Dict[str, Any]) -> Dict[str, Any]:
    """Execute full end-to-end STORMPATH AI trip analysis."""
    origin_str = validated_data["origin"].strip()
    dest_str = validated_data["destination"].strip()
    departure_dt: datetime = validated_data["departure_datetime"]
    load_weight = float(validated_data["load_weight"])
    interval_miles = int(validated_data["checkpoint_interval"])

    # 1. Geocode origin & destination (use provided coords from autocomplete if present)
    if (
        validated_data.get("origin_lat") is not None
        and validated_data.get("origin_lon") is not None
    ):
        origin = {
            "query": origin_str,
            "display_name": origin_str,
            "lat": float(validated_data["origin_lat"]),
            "lon": float(validated_data["origin_lon"]),
        }
    else:
        origin = geocode_location(origin_str)

    if (
        validated_data.get("destination_lat") is not None
        and validated_data.get("destination_lon") is not None
    ):
        destination = {
            "query": dest_str,
            "display_name": dest_str,
            "lat": float(validated_data["destination_lat"]),
            "lon": float(validated_data["destination_lon"]),
        }
    else:
        destination = geocode_location(dest_str)

    # 2. Fetch up to 3 real alternative routes
    routing_result = fetch_alternative_routes(origin, destination)
    raw_routes = routing_result["routes"]

    # 3. Generate checkpoints along each route
    all_coords: List[Tuple[float, float]] = []
    routes_with_cps: List[Dict[str, Any]] = []
    for r in raw_routes:
        cps = generate_checkpoints(
            route_id=r["id"],
            route_name=r["name"],
            coordinates_lat_lon=r["geometry"],
            total_distance_miles=r["distance_miles"],
            total_duration_minutes=r["duration_minutes"],
            departure_dt=departure_dt,
            interval_miles=interval_miles,
        )
        for cp in cps:
            all_coords.append((cp["lat"], cp["lon"]))
        routes_with_cps.append({**r, "base_checkpoints": cps})

    # 4. Batch-fetch Open-Meteo forecasts in parallel
    forecasts = fetch_forecasts_for_coordinates(all_coords)

    # 5. Evaluate checkpoints & analyze route risks
    analyzed_routes: List[Dict[str, Any]] = []
    all_checkpoints: List[Dict[str, Any]] = []

    for r in routes_with_cps:
        evaluated_cps = _evaluate_checkpoints_at_offset(
            r["base_checkpoints"],
            forecasts,
            load_weight=load_weight,
            offset_hours=0,
            include_timeline=True,
        )
        analytics = analyze_route_risk(
            checkpoints=evaluated_cps,
            total_distance_miles=r["distance_miles"],
            duration_minutes=r["duration_minutes"],
        )
        all_checkpoints.extend(evaluated_cps)
        analyzed_routes.append(
            {
                "id": r["id"],
                "name": r["name"],
                "color": r["color"],
                "provider": r["provider"],
                "distance_miles": r["distance_miles"],
                "duration_minutes": r["duration_minutes"],
                "geometry": r["geometry"],
                "analytics": analytics,
                "checkpoints": evaluated_cps,
            }
        )

    # 6. Rank routes lexicographically
    ranking = rank_routes(analyzed_routes)
    ranked_routes = ranking["ranked_routes"]
    recommendation = ranking["recommendation"]

    # 7. Departure Time Intelligence
    departure_intel = _compute_departure_intelligence(
        routes_with_cps,
        forecasts,
        departure_dt=departure_dt,
        load_weight=load_weight,
    )

    trip_summary = {
        "origin": origin,
        "destination": destination,
        "departure_datetime": departure_dt.isoformat(),
        "load_weight_lb": load_weight,
        "checkpoint_interval_miles": interval_miles,
        "requested_routes": routing_result["requested_count"],
        "available_routes": routing_result["available_count"],
        "routing_limitation_note": routing_result["limitation_note"],
        "forecast_slider_hours": FORECAST_SLIDER_HOURS,
    }

    comparison = {
        "routes": [
            {
                "id": r["id"],
                "name": r["name"],
                "color": r["color"],
                "rank": r["rank"],
                **r["analytics"],
            }
            for r in ranked_routes
        ],
        "recommended_route_id": ranking["recommended_route_id"],
        "all_routes_no_travel": ranking["all_routes_no_travel"],
    }

    payload = {
        "trip_summary": trip_summary,
        "routes": ranked_routes,
        "recommended_route": recommendation,
        "comparison": comparison,
        "weather_checkpoints": all_checkpoints,
        "departure_intelligence": departure_intel,
    }

    # 8. Persist TripAnalysis in DB
    trip_record = TripAnalysis.objects.create(
        origin=origin["display_name"][:255],
        destination=destination["display_name"][:255],
        origin_lat=origin["lat"],
        origin_lon=origin["lon"],
        destination_lat=destination["lat"],
        destination_lon=destination["lon"],
        departure_datetime=departure_dt,
        load_weight=load_weight,
        checkpoint_interval=interval_miles,
        recommended_route_id=ranking["recommended_route_id"] or "",
        result_payload=payload,
    )

    payload["trip_id"] = str(trip_record.id)
    return payload
