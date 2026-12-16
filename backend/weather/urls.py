"""URL patterns for weather app."""

from django.urls import path
from .views import weather_forecast

urlpatterns = [
    path("forecast/", weather_forecast, name="weather-forecast"),
]
