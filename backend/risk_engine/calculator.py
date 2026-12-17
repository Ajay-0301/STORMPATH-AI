"""Weather risk classification and checkpoint risk aggregation."""

from typing import Any, Dict, Optional

from .load_rules import apply_load_rules

RISK_LOW = "Low"
RISK_MODERATE = "Moderate"
RISK_HIGH = "High"
RISK_SEVERE = "Severe"
RISK_NO_TRAVEL = "No Travel"
RISK_UNAVAILABLE = "Unavailable"

RISK_LEVELS = (
    RISK_LOW,
    RISK_MODERATE,
    RISK_HIGH,
    RISK_SEVERE,
    RISK_NO_TRAVEL,
)

RISK_ORDER = {
    RISK_LOW: 1,
    RISK_MODERATE: 2,
    RISK_HIGH: 3,
    RISK_SEVERE: 4,
    RISK_NO_TRAVEL: 5,
}

RISK_SCORES = dict(RISK_ORDER)


def classify_wind(wind_mph: float) -> str:
    """Classify wind speed (mph) into STORMPATH risk levels."""
    if wind_mph >= 55.0:
        return RISK_NO_TRAVEL
    if wind_mph >= 45.0:
        return RISK_SEVERE
    if wind_mph >= 35.0:
        return RISK_HIGH
    if wind_mph >= 25.0:
        return RISK_MODERATE
    return RISK_LOW


def classify_rain(rain_in_hr: float) -> str:
    """Classify rainfall intensity (inches/hour) into STORMPATH risk levels."""
    if rain_in_hr > 1.00:
        return RISK_NO_TRAVEL
    if rain_in_hr >= 0.50:
        return RISK_SEVERE
    if rain_in_hr > 0.25:
        return RISK_HIGH
    if rain_in_hr >= 0.10:
        return RISK_MODERATE
    return RISK_LOW


def classify_snow(snow_in_hr: float) -> str:
    """Classify snowfall intensity (inches/hour) into STORMPATH risk levels."""
    if snow_in_hr > 3.0:
        return RISK_NO_TRAVEL
    if snow_in_hr >= 2.0:
        return RISK_SEVERE
    if snow_in_hr > 1.0:
        return RISK_HIGH
    if snow_in_hr >= 0.5:
        return RISK_MODERATE
    return RISK_LOW


def max_risk(*risks: str) -> str:
    """Return the highest severity risk level among the provided levels."""
    valid = [r for r in risks if r in RISK_ORDER]
    if not valid:
        return RISK_UNAVAILABLE
    return max(valid, key=lambda r: RISK_ORDER[r])


def evaluate_checkpoint_risk(
    wind_mph: Optional[float],
    rain_in_hr: Optional[float],
    snow_in_hr: Optional[float],
    load_weight_lb: float,
    forecast_available: bool = True,
) -> Dict[str, Any]:
    """
    Evaluate all weather hazards and truck load rules for a single checkpoint.

    Returns a dictionary containing original wind risk, load-adjusted wind risk,
    rain risk, snow risk, final checkpoint risk, severity score, and an
    explainable summary.
    """
    if (
        not forecast_available
        or wind_mph is None
        or rain_in_hr is None
        or snow_in_hr is None
    ):
        unavailable_reason = (
            "Weather provider data is unavailable. "
            "Risk cannot be verified for this checkpoint."
        )
        return {
            "forecast_available": False,
            "original_wind_risk": RISK_UNAVAILABLE,
            "load_adjusted_wind_risk": RISK_UNAVAILABLE,
            "rain_risk": RISK_UNAVAILABLE,
            "snow_risk": RISK_UNAVAILABLE,
            "final_risk": RISK_UNAVAILABLE,
            "risk_score": None,
            "load_override_applied": False,
            "explanation": unavailable_reason,
        }

    original_wind_risk = classify_wind(wind_mph)
    load_adjusted_wind_risk, load_override_applied, load_reason = apply_load_rules(
        wind_mph=wind_mph,
        base_wind_risk=original_wind_risk,
        load_weight_lb=load_weight_lb,
    )
    rain_risk = classify_rain(rain_in_hr)
    snow_risk = classify_snow(snow_in_hr)

    final_risk = max_risk(load_adjusted_wind_risk, rain_risk, snow_risk)
    risk_score = RISK_SCORES[final_risk]

    reasons = []
    if load_override_applied and load_reason:
        reasons.append(load_reason)

    drivers = []
    if RISK_ORDER[load_adjusted_wind_risk] == risk_score:
        drivers.append(f"wind {wind_mph:.1f} mph ({load_adjusted_wind_risk})")
    if RISK_ORDER[rain_risk] == risk_score and rain_in_hr > 0:
        drivers.append(f"rain {rain_in_hr:.2f} in/hr ({rain_risk})")
    if RISK_ORDER[snow_risk] == risk_score and snow_in_hr > 0:
        drivers.append(f"snow {snow_in_hr:.2f} in/hr ({snow_risk})")

    if not reasons:
        if drivers:
            reasons.append(
                f"Classified as {final_risk} driven by {', '.join(drivers)}."
            )
        else:
            reasons.append(
                f"Classified as {final_risk}: wind {wind_mph:.1f} mph, "
                f"rain {rain_in_hr:.2f} in/hr, snow {snow_in_hr:.2f} in/hr."
            )
    elif drivers:
        reasons.append(f"Final risk is {final_risk} ({', '.join(drivers)}).")

    return {
        "forecast_available": True,
        "original_wind_risk": original_wind_risk,
        "load_adjusted_wind_risk": load_adjusted_wind_risk,
        "rain_risk": rain_risk,
        "snow_risk": snow_risk,
        "final_risk": final_risk,
        "risk_score": risk_score,
        "load_override_applied": load_override_applied,
        "explanation": " ".join(reasons),
    }
