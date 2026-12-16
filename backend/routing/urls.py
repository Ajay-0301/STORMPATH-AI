"""URL patterns for routing app."""

from django.urls import path
from .views import geocode_autocomplete

urlpatterns = [
    path("geocode/", geocode_autocomplete, name="geocode-autocomplete"),
]
