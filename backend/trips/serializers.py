"""Serializers for trip analysis and route comparison."""

from rest_framework import serializers


class TripAnalyzeRequestSerializer(serializers.Serializer):
    """Validate incoming trip analysis request."""

    origin = serializers.CharField(max_length=255, allow_blank=False)
    destination = serializers.CharField(max_length=255, allow_blank=False)
    origin_lat = serializers.FloatField(required=False, allow_null=True)
    origin_lon = serializers.FloatField(required=False, allow_null=True)
    destination_lat = serializers.FloatField(required=False, allow_null=True)
    destination_lon = serializers.FloatField(required=False, allow_null=True)
    departure_datetime = serializers.DateTimeField()
    load_weight = serializers.FloatField(min_value=1.0, max_value=250000.0)
    checkpoint_interval = serializers.ChoiceField(choices=[10, 25, 50])

    def validate(self, attrs):
        if attrs["origin"].strip().lower() == attrs["destination"].strip().lower():
            raise serializers.ValidationError(
                "Origin and destination must be different locations."
            )
        return attrs


class RouteCompareRequestSerializer(serializers.Serializer):
    """Validate route comparison request."""

    trip_id = serializers.UUIDField(required=False)
    routes = serializers.ListField(
        child=serializers.DictField(), required=False, allow_empty=False
    )

    def validate(self, attrs):
        if not attrs.get("trip_id") and not attrs.get("routes"):
            raise serializers.ValidationError(
                "Provide either 'trip_id' or 'routes' to compare."
            )
        return attrs
