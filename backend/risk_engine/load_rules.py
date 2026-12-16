"""Truck load-based wind risk override rules."""

from typing import Optional, Tuple


def apply_load_rules(
    wind_mph: float,
    base_wind_risk: str,
    load_weight_lb: float,
) -> Tuple[str, bool, Optional[str]]:
    """
    Apply truck load-based wind risk rules:

    Rule 1: Wind >= 55 mph -> No Travel regardless of load.
    Rule 2: 45 <= Wind < 55 mph AND load > 30,000 lb -> No Travel.
    Rule 3: 35 <= Wind < 45 mph AND load > 40,000 lb -> Severe.

    Returns (adjusted_risk, override_applied, explanation).
    """
    if wind_mph >= 55.0:
        return "No Travel", False, None

    if 45.0 <= wind_mph < 55.0 and load_weight_lb > 30000.0:
        return (
            "No Travel",
            True,
            (
                f"Wind increased from {base_wind_risk} to No Travel because the truck "
                f"carries {load_weight_lb:,.0f} lb (> 30,000 lb) with {wind_mph:.1f} mph winds."
            ),
        )

    if 35.0 <= wind_mph < 45.0 and load_weight_lb > 40000.0:
        return (
            "Severe",
            True,
            (
                f"Wind increased from {base_wind_risk} to Severe because the truck "
                f"carries {load_weight_lb:,.0f} lb (> 40,000 lb) with {wind_mph:.1f} mph winds."
            ),
        )

    return base_wind_risk, False, None
