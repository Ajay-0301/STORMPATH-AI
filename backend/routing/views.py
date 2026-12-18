"""Routing API views (location autocomplete)."""

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .services import RoutingServiceError, autocomplete_locations


@api_view(["GET"])
def geocode_autocomplete(request):
    """Return debounced location suggestions from Open-Meteo geocoding."""
    query = request.query_params.get("q", "").strip()
    if len(query) < 2:
        return Response({"results": []})

    try:
        results = autocomplete_locations(query, limit=5)
        return Response({"results": results})
    except RoutingServiceError as exc:
        return Response({"error": str(exc)}, status=exc.status_code)
    except Exception:
        return Response(
            {"error": "Unexpected error during location lookup."},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
