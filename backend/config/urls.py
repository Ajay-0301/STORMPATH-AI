"""Root URL configuration for STORMPATH AI."""

from django.contrib import admin
from django.urls import include, path
from trips.views import health_check

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/routing/", include("routing.urls")),
    path("api/weather/", include("weather.urls")),
    path("api/", include("trips.urls")),
]
