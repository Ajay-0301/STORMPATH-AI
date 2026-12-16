"""Database models for STORMPATH AI."""

import uuid
from django.db import models


class TripAnalysis(models.Model):
    """Persisted trip analysis including routes, checkpoints, and risk analytics."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    origin = models.CharField(max_length=255)
    destination = models.CharField(max_length=255)
    origin_lat = models.FloatField()
    origin_lon = models.FloatField()
    destination_lat = models.FloatField()
    destination_lon = models.FloatField()
    departure_datetime = models.DateTimeField()
    load_weight = models.FloatField()
    checkpoint_interval = models.IntegerField()
    recommended_route_id = models.CharField(max_length=32, blank=True, default="")
    result_payload = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.origin} -> {self.destination} ({self.created_at:%Y-%m-%d %H:%M})"
