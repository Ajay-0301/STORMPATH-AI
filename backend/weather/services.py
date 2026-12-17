"""Weather API integration (WeatherAPI.com + Open-Meteo fallback), unit conversion, caching, and ETA matching."""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import requests
from django.conf import settings
from django.core.cache import cache

KMH_TO_MPH = 0.621371192
MM_TO_INCHES = 1.0 / 25.4
CM_TO_INCHES = 1.0 / 2.54

WMO_WEATHER_CODES = {
    0: "Clear Sky",
    1: "Mainly Clear",
    2: "Partly Cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing Rime Fog",
    51: "Light Drizzle",
    53: "Moderate Drizzle",
    55: "Dense Drizzle",
    56: "Light Freezing Drizzle",
    57: "Dense Freezing Drizzle",
    61: "Slight Rain",
    63: "Moderate Rain",
    65: "Heavy Rain",
    66: "Light Freezing Rain",
    67: "Heavy Freezing Rain",
    71: "Slight Snowfall",
    73: "Moderate Snowfall",
    75: "Heavy Snowfall",
    77: "Snow Grains",
    80: "Slight Rain Showers",
    81: "Moderate Rain Showers",
    82: "Violent Rain Showers",
    85: "Slight Snow Showers",
    86: "Heavy Snow Showers",
    95: "Thunderstorm",
    96: "Thunderstorm w/ Slight Hail",
    99: "Thunderstorm w/ Heavy Hail",
}


def kmh_to_mph(kmh: float) -> float:
    """Convert kilometers per hour to miles per hour."""
    return round(kmh * KMH_TO_MPH, 2)


def mm_to_inches(mm: float) -> float:
    """Convert millimeters to inches."""
    return round(mm * MM_TO_INCHES, 3)


def cm_to_inches(cm: float) -> float:
    """Convert centimeters to inches."""
    return round(cm * CM_TO_INCHES, 3)


def describe_weather_code(code: Optional[int]) -> str:
    """Map WMO weather code to human-readable condition."""
    if code is None:
        return "Unknown"
    return WMO_WEATHER_CODES.get(int(code), f"Weather Code {code}")


def _coord_cache_key(lat: float, lon: float) -> str:
    provider = "wxapi" if getattr(settings, "WEATHERAPI_KEY", "") else "meteo"
    return f"stormpath:{provider}:{lat:.2f}:{lon:.2f}"


def _fetch_weatherapi_single(coord: Tuple[float, float]) -> Optional[Dict[str, Any]]:
    """
    Fetch up to 3-day hourly forecast from WeatherAPI.com and normalize into
    the canonical UTC hourly schema used by extract_weather_at_timestamp.
    """
    lat, lon = coord
    api_key = getattr(settings, "WEATHERAPI_KEY", "")
    if not api_key:
        return None

    url = settings.WEATHERAPI_FORECAST_URL
    params = {
        "key": api_key,
        "q": f"{lat:.4f},{lon:.4f}",
        "days": 3,
        "aqi": "no",
        "alerts": "no",
    }

    try:
        resp = requests.get(url, params=params, timeout=settings.API_TIMEOUT_SECONDS)
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException:
        return None

    forecast_days = data.get("forecast", {}).get("forecastday", [])
    if not forecast_days:
        return None

    times: List[str] = []
    wind_mph_list: List[float] = []
    rain_in_list: List[float] = []
    snow_in_list: List[float] = []
    temp_f_list: List[float] = []
    conditions: List[str] = []

    for day in forecast_days:
        for hour in day.get("hour", []):
            epoch = hour.get("time_epoch")
            if epoch is None:
                continue
            dt_utc = datetime.fromtimestamp(int(epoch), tz=timezone.utc)
            times.append(dt_utc.strftime("%Y-%m-%dT%H:%M"))
            wind_mph_list.append(float(hour.get("wind_mph", 0.0)))
            precip_in = float(hour.get("precip_in", 0.0))
            snow_cm = float(hour.get("snow_cm", 0.0))
            snow_in = cm_to_inches(snow_cm)
            temp_f = float(hour.get("temp_f", 0.0))
            # WeatherAPI precip_in includes melted snow equivalent; avoid double-counting pure snow as rain
            rain_in = 0.0 if (snow_cm > 0 and temp_f <= 32.0) else precip_in
            rain_in_list.append(round(rain_in, 3))
            snow_in_list.append(snow_in)
            temp_f_list.append(temp_f)
            conditions.append(
                hour.get("condition", {}).get("text", "Unknown")
            )

    if not times:
        return None

    return {
        "provider": "WeatherAPI",
        "hourly": {
            "time": times,
            "wind_mph": wind_mph_list,
            "rain_in_hr": rain_in_list,
            "snow_in_hr": snow_in_list,
            "temperature_2m": temp_f_list,
            "weather_condition": conditions,
        },
    }


def _fetch_open_meteo_batch(
    coords: List[Tuple[float, float]]
) -> List[Optional[Dict[str, Any]]]:
    """Fetch 7-day hourly forecast for a batch of (lat, lon) coordinates."""
    if not coords:
        return []

    url = settings.OPEN_METEO_FORECAST_URL
    params = {
        "latitude": ",".join(f"{lat:.4f}" for lat, _ in coords),
        "longitude": ",".join(f"{lon:.4f}" for _, lon in coords),
        "hourly": "temperature_2m,rain,snowfall,wind_speed_10m,weather_code",
        "wind_speed_unit": "kmh",
        "precipitation_unit": "mm",
        "temperature_unit": "fahrenheit",
        "timezone": "UTC",
        "forecast_days": 7,
    }

    try:
        resp = requests.get(
            url, params=params, timeout=settings.API_TIMEOUT_SECONDS
        )
        resp.raise_for_status()
        payload = resp.json()
    except requests.RequestException:
        return [
            {
                "provider_error": "Open-Meteo weather provider unavailable",
                "hourly": {},
            }
            for _ in coords
        ]

    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict) and "hourly" in payload:
        return [payload]
    return [None] * len(coords)


def fetch_forecasts_for_coordinates(
    coords: List[Tuple[float, float]]
) -> Dict[Tuple[float, float], Optional[Dict[str, Any]]]:
    """
    Fetch hourly weather forecasts for all coordinates using cache +
    parallel WeatherAPI.com requests (when WEATHERAPI_KEY is set) or
    batched Open-Meteo requests.
    """
    results: Dict[Tuple[float, float], Optional[Dict[str, Any]]] = {}
    uncached: List[Tuple[float, float]] = []

    for lat, lon in coords:
        rounded = (round(lat, 4), round(lon, 4))
        key = _coord_cache_key(lat, lon)
        cached = cache.get(key)
        if cached is not None:
            results[rounded] = cached
        elif rounded not in results:
            results[rounded] = None
            uncached.append(rounded)

    if not uncached:
        return results

    use_weatherapi = bool(getattr(settings, "WEATHERAPI_KEY", ""))

    if use_weatherapi:
        with ThreadPoolExecutor(max_workers=min(8, len(uncached))) as executor:
            future_map = {
                executor.submit(_fetch_weatherapi_single, coord): coord
                for coord in uncached
            }
            for future in as_completed(future_map):
                coord = future_map[future]
                item = future.result()
                results[coord] = item
                if item is not None:
                    cache.set(
                        _coord_cache_key(coord[0], coord[1]),
                        item,
                        timeout=settings.WEATHER_CACHE_TTL_SECONDS,
                    )
        return results

    batch_size = 35
    batches = [
        uncached[i : i + batch_size] for i in range(0, len(uncached), batch_size)
    ]

    with ThreadPoolExecutor(max_workers=min(4, len(batches))) as executor:
        future_map = {
            executor.submit(_fetch_open_meteo_batch, batch): batch for batch in batches
        }
        for future in as_completed(future_map):
            batch = future_map[future]
            batch_data = future.result()
            for coord, item in zip(batch, batch_data):
                results[coord] = item
                if item is not None:
                    cache.set(
                        _coord_cache_key(coord[0], coord[1]),
                        item,
                        timeout=settings.WEATHER_CACHE_TTL_SECONDS,
                    )

    return results


def extract_weather_at_timestamp(
    forecast_data: Optional[Dict[str, Any]],
    target_dt: datetime,
) -> Dict[str, Any]:
    """
    Match target_dt (converted to UTC) to the nearest hourly forecast slot.
    Supports both WeatherAPI-normalized payloads and Open-Meteo payloads.
    Explicitly marks forecast_available=False if data is missing or out of range.
    """
    if not forecast_data:
        return {
            "forecast_available": False,
            "forecast_timestamp": None,
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": None,
            "weather_condition": "Weather Provider Unavailable",
        }

    if forecast_data.get("provider_error"):
        return {
            "forecast_available": False,
            "forecast_timestamp": None,
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": None,
            "weather_condition": forecast_data["provider_error"],
        }

    if "hourly" not in forecast_data:
        return {
            "forecast_available": False,
            "forecast_timestamp": None,
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": None,
            "weather_condition": "Forecast Unavailable",
        }

    hourly = forecast_data["hourly"]
    times: List[str] = hourly.get("time", [])
    if not times:
        return {
            "forecast_available": False,
            "forecast_timestamp": None,
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": None,
            "weather_condition": "Forecast Unavailable",
        }

    target_utc = (
        target_dt.astimezone(timezone.utc)
        if target_dt.tzinfo
        else target_dt.replace(tzinfo=timezone.utc)
    )
    if target_utc.minute >= 30:
        rounded_utc = (target_utc + timedelta(hours=1)).replace(
            minute=0, second=0, microsecond=0
        )
    else:
        rounded_utc = target_utc.replace(minute=0, second=0, microsecond=0)

    target_str = rounded_utc.strftime("%Y-%m-%dT%H:%M")

    try:
        idx = times.index(target_str)
    except ValueError:
        return {
            "forecast_available": False,
            "forecast_timestamp": None,
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": None,
            "weather_condition": "Outside Forecast Window",
        }

    # Pre-converted WeatherAPI format
    if "wind_mph" in hourly:
        wind_mph = hourly.get("wind_mph", [None])[idx]
        rain_in = hourly.get("rain_in_hr", [None])[idx]
        snow_in = hourly.get("snow_in_hr", [None])[idx]
        temp_f = hourly.get("temperature_2m", [None])[idx]
        condition = hourly.get("weather_condition", ["Unknown"])[idx]

        if wind_mph is None or rain_in is None or snow_in is None:
            return {
                "forecast_available": False,
                "forecast_timestamp": times[idx] + "Z",
                "wind_mph": None,
                "rain_in_hr": None,
                "snow_in_hr": None,
                "temperature_f": temp_f,
                "weather_condition": "Forecast Unavailable",
            }

        return {
            "forecast_available": True,
            "forecast_timestamp": times[idx] + "Z",
            "wind_mph": round(float(wind_mph), 2),
            "rain_in_hr": round(float(rain_in), 3),
            "snow_in_hr": round(float(snow_in), 3),
            "temperature_f": round(float(temp_f), 1) if temp_f is not None else None,
            "weather_condition": condition,
        }

    # Open-Meteo format
    wind_kmh = hourly.get("wind_speed_10m", [None])[idx]
    rain_mm = hourly.get("rain", [None])[idx]
    snow_cm = hourly.get("snowfall", [None])[idx]
    temp_f = hourly.get("temperature_2m", [None])[idx]
    wmo_code = hourly.get("weather_code", [None])[idx]

    if wind_kmh is None or rain_mm is None or snow_cm is None:
        return {
            "forecast_available": False,
            "forecast_timestamp": times[idx] + "Z",
            "wind_mph": None,
            "rain_in_hr": None,
            "snow_in_hr": None,
            "temperature_f": temp_f,
            "weather_condition": "Forecast Unavailable",
        }

    return {
        "forecast_available": True,
        "forecast_timestamp": times[idx] + "Z",
        "wind_mph": kmh_to_mph(float(wind_kmh)),
        "rain_in_hr": mm_to_inches(float(rain_mm)),
        "snow_in_hr": cm_to_inches(float(snow_cm)),
        "temperature_f": round(float(temp_f), 1) if temp_f is not None else None,
        "weather_condition": describe_weather_code(wmo_code),
    }


def check_weather_api_health() -> Dict[str, Any]:
    """Quick connectivity check for configured weather provider."""
    api_key = getattr(settings, "WEATHERAPI_KEY", "")
    if api_key:
        try:
            resp = requests.get(
                settings.WEATHERAPI_CURRENT_URL,
                params={
                    "key": api_key,
                    "q": (
                        f"{settings.WEATHER_HEALTH_CHECK_LATITUDE:.2f},"
                        f"{settings.WEATHER_HEALTH_CHECK_LONGITUDE:.2f}"
                    ),
                    "aqi": "no",
                },
                timeout=5,
            )
            return {
                "connected": resp.status_code == 200,
                "rate_limited": resp.status_code == 429,
                "status_code": resp.status_code,
                "provider": "WeatherAPI.com",
            }
        except requests.RequestException:
            return {
                "connected": False,
                "rate_limited": False,
                "status_code": None,
                "provider": "WeatherAPI.com",
            }

    try:
        resp = requests.get(
            settings.OPEN_METEO_FORECAST_URL,
            params={
                "latitude": settings.WEATHER_HEALTH_CHECK_LATITUDE,
                "longitude": settings.WEATHER_HEALTH_CHECK_LONGITUDE,
                "hourly": "wind_speed_10m",
                "forecast_days": 1,
            },
            timeout=5,
        )
        return {
            "connected": resp.status_code == 200,
            "rate_limited": resp.status_code == 429,
            "status_code": resp.status_code,
            "provider": "Open-Meteo",
        }
    except requests.RequestException:
        return {
            "connected": False,
            "rate_limited": False,
            "status_code": None,
            "provider": "Open-Meteo",
        }
