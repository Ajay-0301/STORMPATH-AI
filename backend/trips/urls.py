"""URL patterns for trips app."""

from django.urls import path
from .views import analyze_trip, compare_routes, get_route_checkpoints, get_trip_detail

urlpatterns = [
    path("trips/analyze/", analyze_trip, name="analyze-trip"),
    path("trips/<uuid:trip_id>/", get_trip_detail, name="trip-detail"),
    path(
        "routes/<str:route_id>/checkpoints/",
        get_route_checkpoints,
        name="route-checkpoints",
    ),
    path("routes/compare/", compare_routes, name="compare-routes"),
]
