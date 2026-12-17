"""Route risk analytics and lexicographical route recommendation engine."""

from typing import Any, Dict, List, Optional, Tuple

from .calculator import (
    RISK_HIGH,
    RISK_LOW,
    RISK_MODERATE,
    RISK_NO_TRAVEL,
    RISK_SCORES,
    RISK_SEVERE,
    RISK_UNAVAILABLE,
)


def analyze_route_risk(
    checkpoints: List[Dict[str, Any]],
    total_distance_miles: float,
    duration_minutes: float,
) -> Dict[str, Any]:
    """
    Aggregate segment-weighted risk miles and compute distance-weighted average risk score.

    Each checkpoint's `segment_miles` represents the exact distance of that segment
    (including any final partial segment to the destination), so the sum of
    segment miles equals the total route distance.
    """
    risk_miles = {
        RISK_LOW: 0.0,
        RISK_MODERATE: 0.0,
        RISK_HIGH: 0.0,
        RISK_SEVERE: 0.0,
        RISK_NO_TRAVEL: 0.0,
        RISK_UNAVAILABLE: 0.0,
    }

    weighted_score_sum = 0.0
    scored_miles = 0.0
    affected_checkpoints = 0
    unavailable_checkpoints = 0

    for cp in checkpoints:
        seg_miles = float(cp.get("segment_miles", 0.0))
        final_risk = cp.get("final_risk", RISK_UNAVAILABLE)

        if final_risk in risk_miles:
            risk_miles[final_risk] += seg_miles
        else:
            risk_miles[RISK_UNAVAILABLE] += seg_miles

        if final_risk == RISK_UNAVAILABLE or not cp.get("forecast_available", True):
            unavailable_checkpoints += 1
        else:
            score = RISK_SCORES[final_risk]
            weighted_score_sum += seg_miles * score
            scored_miles += seg_miles
            if final_risk in (RISK_MODERATE, RISK_HIGH, RISK_SEVERE, RISK_NO_TRAVEL):
                affected_checkpoints += 1

    avg_risk_score = (
        round(weighted_score_sum / scored_miles, 3) if scored_miles > 0 else 0.0
    )

    return {
        "total_distance_miles": round(total_distance_miles, 2),
        "duration_minutes": round(duration_minutes, 1),
        "low_risk_miles": round(risk_miles[RISK_LOW], 2),
        "moderate_risk_miles": round(risk_miles[RISK_MODERATE], 2),
        "high_risk_miles": round(risk_miles[RISK_HIGH], 2),
        "severe_risk_miles": round(risk_miles[RISK_SEVERE], 2),
        "no_travel_miles": round(risk_miles[RISK_NO_TRAVEL], 2),
        "unavailable_miles": round(risk_miles[RISK_UNAVAILABLE], 2),
        "average_risk_score": avg_risk_score,
        "checkpoint_count": len(checkpoints),
        "affected_checkpoints": affected_checkpoints,
        "unavailable_checkpoints": unavailable_checkpoints,
        "has_no_travel": risk_miles[RISK_NO_TRAVEL] > 0,
        "weather_verification_complete": unavailable_checkpoints == 0,
    }


def _route_sort_key(route: Dict[str, Any]) -> Tuple[float, float, float, float, float]:
    """
    Lexicographical safety-first ranking key:
    1. Fewest No-Travel miles (never recommend No Travel over safe routes)
    2. Fewest Severe-risk miles
    3. Fewest High-risk miles
    4. Lowest distance-weighted average risk score
    5. Shortest travel duration
    """
    analytics = route["analytics"]
    return (
        float(analytics["no_travel_miles"]),
        float(analytics["severe_risk_miles"]),
        float(analytics["high_risk_miles"]),
        float(analytics["average_risk_score"]),
        float(analytics["duration_minutes"]),
    )


def rank_routes(routes: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Rank routes using strict lexicographical safety priority and generate
    an explainable recommendation.
    """
    if not routes:
        return {
            "ranked_routes": [],
            "recommended_route_id": None,
            "all_routes_no_travel": False,
            "recommendation": None,
        }

    sorted_routes = sorted(routes, key=_route_sort_key)
    for idx, route in enumerate(sorted_routes, start=1):
        route["rank"] = idx

    best = sorted_routes[0]
    best_a = best["analytics"]
    all_no_travel = all(r["analytics"]["has_no_travel"] for r in sorted_routes)
    some_no_travel = any(r["analytics"]["has_no_travel"] for r in sorted_routes)

    fastest_duration = min(r["analytics"]["duration_minutes"] for r in sorted_routes)
    extra_minutes = round(best_a["duration_minutes"] - fastest_duration, 1)
    weather_verification_complete = all(
        r["analytics"].get("weather_verification_complete", True)
        for r in sorted_routes
    )
    safe_to_travel = not all_no_travel and weather_verification_complete

    reasons: List[str] = []
    if all_no_travel:
        headline = (
            f"TRAVEL NOT RECOMMENDED: ALL ROUTES CONTAIN NO-TRAVEL CONDITIONS "
            f"(SAFEST OPTION: {best['name'].upper()})"
        )
        reasons.append(
            "Every available route includes No Travel weather or load-restricted segments. "
            "Reassess departure time or delay the trip until severe weather clears."
        )
    else:
        headline = f"RECOMMENDED ROUTE: {best['name'].upper()}"
        if not weather_verification_complete:
            headline = (
                f"CONDITIONAL ROUTE: {best['name'].upper()} "
                "(WEATHER VERIFICATION INCOMPLETE)"
            )
            reasons.append(
                "Weather data is unavailable for one or more checkpoints. "
                "This route selection is provisional and must not be treated as travel authorization."
            )
        if some_no_travel:
            no_travel_names = [
                r["name"] for r in sorted_routes if r["analytics"]["has_no_travel"]
            ]
            reasons.append(
                f"Avoids No-Travel conditions present on {', '.join(no_travel_names)}."
            )

    others = [r for r in sorted_routes if r["id"] != best["id"]]
    if others:
        next_best = others[0]
        next_a = next_best["analytics"]
        sev_diff = round(next_a["severe_risk_miles"] - best_a["severe_risk_miles"], 2)
        high_diff = round(next_a["high_risk_miles"] - best_a["high_risk_miles"], 2)
        if sev_diff > 0:
            reasons.append(
                f"{sev_diff:.1f} fewer Severe-risk miles than {next_best['name']}."
            )
        elif best_a["severe_risk_miles"] == 0:
            reasons.append("Zero Severe-risk miles along the entire corridor.")

        if high_diff > 0:
            reasons.append(
                f"{high_diff:.1f} fewer High-risk miles than {next_best['name']}."
            )
        elif best_a["average_risk_score"] < next_a["average_risk_score"]:
            reasons.append(
                f"Lower distance-weighted average risk ({best_a['average_risk_score']:.2f} "
                f"vs {next_a['average_risk_score']:.2f} on {next_best['name']})."
            )

    if extra_minutes > 0:
        reasons.append(
            f"Only {extra_minutes:.0f} minutes longer than the fastest route."
        )
    else:
        reasons.append("Also the fastest available route.")

    recommendation = {
        "recommended_route_id": best["id"],
        "recommended_route_name": best["name"],
        "headline": headline,
        "all_routes_no_travel": all_no_travel,
        "safe_to_travel": safe_to_travel,
        "reasons": reasons,
    }

    return {
        "ranked_routes": sorted_routes,
        "recommended_route_id": best["id"],
        "all_routes_no_travel": all_no_travel,
        "recommendation": recommendation,
    }
