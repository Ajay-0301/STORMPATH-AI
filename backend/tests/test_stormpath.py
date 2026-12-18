"""Comprehensive unit tests for STORMPATH AI risk engine, routing, weather, and APIs."""

from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch

from django.test import TestCase
from rest_framework.test import APIClient

from risk_engine.calculator import (
    classify_rain,
    classify_snow,
    classify_wind,
    evaluate_checkpoint_risk,
)
from risk_engine.route_analyzer import analyze_route_risk, rank_routes
from routing.services import (
    RoutingServiceError,
    autocomplete_locations,
    generate_checkpoints,
    haversine_miles,
)
from weather.services import (
    cm_to_inches,
    extract_weather_at_timestamp,
    kmh_to_mph,
    mm_to_inches,
)


class WeatherClassificationTests(TestCase):
    def test_wind_thresholds(self):
        self.assertEqual(classify_wind(24.0), "Low")
        self.assertEqual(classify_wind(25.0), "Moderate")
        self.assertEqual(classify_wind(35.0), "High")
        self.assertEqual(classify_wind(45.0), "Severe")
        self.assertEqual(classify_wind(55.0), "No Travel")

    def test_rain_thresholds(self):
        self.assertEqual(classify_rain(0.09), "Low")
        self.assertEqual(classify_rain(0.10), "Moderate")
        self.assertEqual(classify_rain(0.50), "Severe")
        self.assertEqual(classify_rain(1.00), "Severe")
        self.assertEqual(classify_rain(1.01), "No Travel")

    def test_snow_thresholds(self):
        self.assertEqual(classify_snow(0.49), "Low")
        self.assertEqual(classify_snow(0.50), "Moderate")
        self.assertEqual(classify_snow(1.00), "Moderate")
        self.assertEqual(classify_snow(2.00), "Severe")
        self.assertEqual(classify_snow(3.00), "Severe")
        self.assertEqual(classify_snow(3.01), "No Travel")


class LoadRuleTests(TestCase):
    def test_30000_lb_with_45_mph_wind_stays_severe(self):
        res = evaluate_checkpoint_risk(45.0, 0.0, 0.0, load_weight_lb=30000)
        self.assertEqual(res["original_wind_risk"], "Severe")
        self.assertEqual(res["load_adjusted_wind_risk"], "Severe")
        self.assertEqual(res["final_risk"], "Severe")
        self.assertFalse(res["load_override_applied"])

    def test_30001_lb_with_45_mph_wind_becomes_no_travel(self):
        res = evaluate_checkpoint_risk(45.0, 0.0, 0.0, load_weight_lb=30001)
        self.assertEqual(res["original_wind_risk"], "Severe")
        self.assertEqual(res["load_adjusted_wind_risk"], "No Travel")
        self.assertEqual(res["final_risk"], "No Travel")
        self.assertTrue(res["load_override_applied"])
        self.assertIn("30,000 lb", res["explanation"])

    def test_40000_lb_with_35_mph_wind_stays_high(self):
        res = evaluate_checkpoint_risk(35.0, 0.0, 0.0, load_weight_lb=40000)
        self.assertEqual(res["original_wind_risk"], "High")
        self.assertEqual(res["load_adjusted_wind_risk"], "High")
        self.assertEqual(res["final_risk"], "High")
        self.assertFalse(res["load_override_applied"])

    def test_40001_lb_with_35_mph_wind_becomes_severe(self):
        res = evaluate_checkpoint_risk(35.0, 0.0, 0.0, load_weight_lb=40001)
        self.assertEqual(res["original_wind_risk"], "High")
        self.assertEqual(res["load_adjusted_wind_risk"], "Severe")
        self.assertEqual(res["final_risk"], "Severe")
        self.assertTrue(res["load_override_applied"])

    def test_any_load_with_55_mph_wind_is_no_travel(self):
        for load in (5000, 30000, 50000):
            res = evaluate_checkpoint_risk(55.0, 0.0, 0.0, load_weight_lb=load)
            self.assertEqual(res["final_risk"], "No Travel")

    def test_missing_forecast_is_explicitly_unavailable(self):
        res = evaluate_checkpoint_risk(None, None, None, load_weight_lb=20000, forecast_available=False)
        self.assertFalse(res["forecast_available"])
        self.assertEqual(res["final_risk"], "Unavailable")


class RouteRankingTests(TestCase):
    def _make_route(self, rid, name, no_travel, severe, high, avg, duration):
        return {
            "id": rid,
            "name": name,
            "analytics": {
                "no_travel_miles": no_travel,
                "severe_risk_miles": severe,
                "high_risk_miles": high,
                "average_risk_score": avg,
                "duration_minutes": duration,
                "has_no_travel": no_travel > 0,
            },
        }

    def test_fewer_severe_miles_wins_over_faster_time(self):
        r_a = self._make_route("route_a", "Route A", 0, 12.0, 0.0, 2.0, 120.0)
        r_b = self._make_route("route_b", "Route B", 0, 0.0, 20.0, 2.5, 180.0)
        res = rank_routes([r_a, r_b])
        self.assertEqual(res["recommended_route_id"], "route_b")

    def test_fewer_high_miles_wins_when_severe_equal(self):
        r_a = self._make_route("route_a", "Route A", 0, 5.0, 15.0, 2.0, 120.0)
        r_b = self._make_route("route_b", "Route B", 0, 5.0, 4.0, 2.4, 150.0)
        res = rank_routes([r_a, r_b])
        self.assertEqual(res["recommended_route_id"], "route_b")

    def test_lower_avg_risk_wins_when_severe_and_high_equal(self):
        r_a = self._make_route("route_a", "Route A", 0, 0.0, 0.0, 1.8, 120.0)
        r_b = self._make_route("route_b", "Route B", 0, 0.0, 0.0, 1.2, 160.0)
        res = rank_routes([r_a, r_b])
        self.assertEqual(res["recommended_route_id"], "route_b")

    def test_shorter_travel_time_breaks_final_tie(self):
        r_a = self._make_route("route_a", "Route A", 0, 0.0, 0.0, 1.2, 140.0)
        r_b = self._make_route("route_b", "Route B", 0, 0.0, 0.0, 1.2, 115.0)
        res = rank_routes([r_a, r_b])
        self.assertEqual(res["recommended_route_id"], "route_b")

    def test_all_no_travel_routes_trigger_warning(self):
        r_a = self._make_route("route_a", "Route A", 10.0, 5.0, 0.0, 4.5, 120.0)
        r_b = self._make_route("route_b", "Route B", 20.0, 0.0, 0.0, 4.0, 110.0)
        res = rank_routes([r_a, r_b])
        self.assertTrue(res["all_routes_no_travel"])
        self.assertFalse(res["recommendation"]["safe_to_travel"])

    def test_incomplete_weather_verification_is_not_safe_to_travel(self):
        r_a = self._make_route("route_a", "Route A", 0, 0.0, 0.0, 0.0, 120.0)
        r_a["analytics"]["weather_verification_complete"] = False
        r_a["analytics"]["unavailable_checkpoints"] = 5
        r_b = self._make_route("route_b", "Route B", 0, 0.0, 0.0, 0.0, 115.0)
        r_b["analytics"]["weather_verification_complete"] = False
        r_b["analytics"]["unavailable_checkpoints"] = 3
        res = rank_routes([r_a, r_b])
        self.assertFalse(res["recommendation"]["safe_to_travel"])
        self.assertIn("WEATHER VERIFICATION INCOMPLETE", res["recommendation"]["headline"])


class RoutingAndWeatherUtilityTests(TestCase):
    @patch("routing.services.cache")
    @patch("routing.services.requests.get")
    def test_open_meteo_geocoding_results_are_normalized(
        self, mock_get, mock_cache
    ):
        mock_cache.get.return_value = None
        response = Mock()
        response.json.return_value = {
            "results": [
                {
                    "name": "Denver",
                    "admin1": "Colorado",
                    "admin2": "Denver",
                    "country": "United States",
                    "latitude": 39.73915,
                    "longitude": -104.9847,
                    "feature_code": "PPLA",
                }
            ]
        }
        mock_get.return_value = response

        results = autocomplete_locations("Denver, CO", limit=1)

        self.assertEqual(
            results,
            [
                {
                    "display_name": "Denver, Colorado, United States",
                    "lat": 39.73915,
                    "lon": -104.9847,
                    "type": "PPLA",
                }
            ],
        )
        self.assertEqual(mock_get.call_args.kwargs["params"]["name"], "Denver, CO")
        self.assertEqual(mock_get.call_args.kwargs["params"]["count"], 1)
        mock_cache.set.assert_called_once()

    def test_checkpoint_generation_and_partial_final_segment(self):
        coords = [[37.7749, -122.4194], [38.0, -122.0], [38.5816, -121.4944]]
        dep = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
        cps = generate_checkpoints(
            route_id="route_a",
            route_name="Route A",
            coordinates_lat_lon=coords,
            total_distance_miles=84.0,
            total_duration_minutes=90.0,
            departure_dt=dep,
            interval_miles=25.0,
        )
        # 25, 50, 75, 84 -> 4 checkpoints
        self.assertEqual(len(cps), 4)
        self.assertEqual([c["distance_from_origin_miles"] for c in cps], [25.0, 50.0, 75.0, 84.0])
        self.assertEqual([c["segment_miles"] for c in cps], [25.0, 25.0, 25.0, 9.0])
        self.assertAlmostEqual(sum(c["segment_miles"] for c in cps), 84.0, places=2)
        self.assertEqual(cps[-1]["eta_minutes"], 90.0)
        expected_final_eta = (dep + timedelta(minutes=90)).isoformat()
        self.assertEqual(cps[-1]["eta_iso"], expected_final_eta)

    def test_haversine_distance_sanity(self):
        # San Francisco to Sacramento is roughly ~75 miles straight line
        d = haversine_miles(37.7749, -122.4194, 38.5816, -121.4944)
        self.assertTrue(70.0 < d < 85.0)

    def test_unit_conversions(self):
        self.assertAlmostEqual(kmh_to_mph(100.0), 62.14, places=2)
        self.assertAlmostEqual(mm_to_inches(25.4), 1.0, places=3)
        self.assertAlmostEqual(cm_to_inches(2.54), 1.0, places=3)

    def test_weather_eta_matching_and_missing_slot(self):
        sample_forecast = {
            "hourly": {
                "time": ["2026-12-15T08:00", "2026-12-15T09:00"],
                "wind_speed_10m": [40.23, 56.33],
                "rain": [0.0, 12.7],
                "snowfall": [0.0, 0.0],
                "temperature_2m": [55.0, 52.0],
                "weather_code": [2, 63],
            }
        }
        # 08:40 UTC rounds to 09:00 UTC
        dt = datetime(2026, 12, 15, 8, 40, tzinfo=timezone.utc)
        wx = extract_weather_at_timestamp(sample_forecast, dt)
        self.assertTrue(wx["forecast_available"])
        self.assertEqual(wx["forecast_timestamp"], "2026-12-15T09:00Z")
        self.assertAlmostEqual(wx["rain_in_hr"], 0.5, places=2)

        # Outside forecast window
        out_dt = datetime(2026, 12, 25, 8, 0, tzinfo=timezone.utc)
        missing = extract_weather_at_timestamp(sample_forecast, out_dt)
        self.assertFalse(missing["forecast_available"])

    def test_weather_provider_error_is_explicitly_unavailable(self):
        provider_error = {
            "provider_error": "Open-Meteo weather provider unavailable",
            "hourly": {},
        }
        dt = datetime(2026, 12, 17, 8, 0, tzinfo=timezone.utc)
        wx = extract_weather_at_timestamp(provider_error, dt)
        self.assertFalse(wx["forecast_available"])
        self.assertEqual(wx["wind_mph"], None)
        self.assertIn("provider unavailable", wx["weather_condition"].lower())


class ApiErrorHandlingTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_analyze_trip_rejects_invalid_load(self):
        resp = self.client.post(
            "/api/trips/analyze/",
            {
                "origin": "Denver, CO",
                "destination": "Cheyenne, WY",
                "departure_datetime": "2026-12-15T08:00:00Z",
                "load_weight": -100,
                "checkpoint_interval": 10,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    @patch("trips.services.geocode_location", side_effect=RoutingServiceError("Service unavailable", 503))
    def test_analyze_trip_handles_routing_api_failure(self, _mock_geo):
        resp = self.client.post(
            "/api/trips/analyze/",
            {
                "origin": "Denver, CO",
                "destination": "Cheyenne, WY",
                "departure_datetime": "2026-12-15T08:00:00Z",
                "load_weight": 35000,
                "checkpoint_interval": 10,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 503)
        self.assertIn("error", resp.json())
