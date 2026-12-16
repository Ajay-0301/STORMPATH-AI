"""REST API views for trips and route comparison."""

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from risk_engine.route_analyzer import rank_routes
from routing.services import RoutingServiceError
from weather.services import check_weather_api_health

from .models import TripAnalysis
from .serializers import RouteCompareRequestSerializer, TripAnalyzeRequestSerializer
from .services import run_trip_analysis


@api_view(["GET"])
def health_check(request):
    """System and weather API health endpoint."""
    wx_status = check_weather_api_health()
    return Response(
        {
            "status": "ok",
            "service": "STORMPATH AI Backend",
            "weather_api": wx_status,
        }
    )


@api_view(["POST"])
def analyze_trip(request):
    """Analyze alternative routes, checkpoint weather, load rules, and rank routes."""
    serializer = TripAnalyzeRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"error": "Invalid trip parameters.", "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        result = run_trip_analysis(serializer.validated_data)
        return Response(result, status=status.HTTP_200_OK)
    except RoutingServiceError as exc:
        return Response({"error": str(exc)}, status=exc.status_code)
    except Exception as exc:
        return Response(
            {"error": f"Trip analysis failed: {exc}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["GET"])
def get_trip_detail(request, trip_id):
    """Retrieve a previously computed trip analysis."""
    trip = get_object_or_404(TripAnalysis, id=trip_id)
    payload = dict(trip.result_payload)
    payload["trip_id"] = str(trip.id)
    return Response(payload)


@api_view(["GET"])
def get_route_checkpoints(request, route_id):
    """Retrieve checkpoints for a specific route within a trip analysis."""
    trip_id = request.query_params.get("trip_id")
    if trip_id:
        trip = get_object_or_404(TripAnalysis, id=trip_id)
    else:
        trip = TripAnalysis.objects.first()
        if not trip:
            return Response(
                {"error": "No trip analysis found."},
                status=status.HTTP_404_NOT_FOUND,
            )

    routes = trip.result_payload.get("routes", [])
    for r in routes:
        if r.get("id") == route_id:
            return Response(
                {
                    "trip_id": str(trip.id),
                    "route_id": route_id,
                    "route_name": r.get("name"),
                    "checkpoints": r.get("checkpoints", []),
                }
            )
    return Response(
        {"error": f"Route '{route_id}' not found in trip '{trip.id}'."},
        status=status.HTTP_404_NOT_FOUND,
    )


@api_view(["POST"])
def compare_routes(request):
    """Compare and rank routes from an existing trip_id or provided route list."""
    serializer = RouteCompareRequestSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(
            {"error": "Invalid comparison request.", "details": serializer.errors},
            status=status.HTTP_400_BAD_REQUEST,
        )

    trip_id = serializer.validated_data.get("trip_id")
    if trip_id:
        trip = get_object_or_404(TripAnalysis, id=trip_id)
        return Response(
            {
                "trip_id": str(trip.id),
                "comparison": trip.result_payload.get("comparison"),
                "recommended_route": trip.result_payload.get("recommended_route"),
            }
        )

    routes = serializer.validated_data["routes"]
    ranked = rank_routes(routes)
    return Response(ranked)
