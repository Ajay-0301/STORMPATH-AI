"""Weather API views."""

from datetime import datetime
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .services import extract_weather_at_timestamp, fetch_forecasts_for_coordinates


@api_view(["GET"])
def weather_forecast(request):
    """Retrieve weather forecast for a given lat, lon, and optional ISO timestamp."""
    try:
        lat = float(request.query_params.get("lat", ""))
        lon = float(request.query_params.get("lon", ""))
    except (TypeError, ValueError):
        return Response(
            {"error": "Valid numeric 'lat' and 'lon' query parameters are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    time_str = request.query_params.get("timestamp")
    if time_str:
        try:
            target_dt = datetime.fromisoformat(time_str.replace("Z", "+00:00"))
        except ValueError:
            return Response(
                {"error": "Invalid ISO timestamp format."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        target_dt = datetime.now().astimezone()

    forecasts = fetch_forecasts_for_coordinates([(lat, lon)])
    raw = forecasts.get((round(lat, 4), round(lon, 4)))
    extracted = extract_weather_at_timestamp(raw, target_dt)
    return Response(
        {
            "lat": lat,
            "lon": lon,
            "requested_timestamp": target_dt.isoformat(),
            **extracted,
        }
    )
