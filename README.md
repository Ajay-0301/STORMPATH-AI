# STORMPATH AI — Intelligent Weather-Aware Truck Routing & Risk Intelligence Platform

STORMPATH AI is a full-stack logistics command center that evaluates alternative trucking routes against **ETA-matched weather forecasts**, **truck load weight wind-override rules**, and **segment-weighted corridor risk analytics** to recommend the safest route.

---

## 1. Main Features

- **Real Alternative Route Engine**: Fetches up to 3 real alternative driving routes via OSRM (or OpenRouteService when `ORS_API_KEY` is configured), preserving full route geometry, distance, and duration without fabricating routes.
- **ETA-Matched Weather Checkpoints**: Samples checkpoints every 10, 25, or 50 miles along each route polyline, computes cumulative ETA (`Departure Time + Cumulative Travel Duration`), and matches Open-Meteo hourly forecasts in UTC to each checkpoint's exact arrival time.
- **Truck Load-Based Risk Engine**: Classifies wind, rainfall, and snowfall into 5 severity tiers (`Low`, `Moderate`, `High`, `Severe`, `No Travel`) and applies load-weight overrides (>30,000 lb and >40,000 lb).
- **Lexicographical Safety-First Route Ranking**: Ranks routes strictly by:
  1. Fewest `No Travel` miles
  2. Fewest `Severe` risk miles
  3. Fewest `High` risk miles
  4. Lowest distance-weighted average risk score
  5. Shortest travel duration
- **Interactive Weather Intelligence Map & Corridor Heatmap**: Built with React Leaflet on a dark CartoDB canvas with route toggles, fit-to-route, interactive checkpoint popups, and a real-data corridor heatmap driven by a **0h–48h Forecast Slider**.
- **Weather Risk Timeline & Departure Time Intelligence**: Chronological checkpoint timeline (click to locate on map) and departure shift analysis (`Current`, `+3h`, `+6h`, `+12h`).

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide React, React Leaflet, Recharts
- **Backend**: Python 3.13, Django 5, Django REST Framework, Gunicorn, WhiteNoise
- **Database**: PostgreSQL (production via `DATABASE_URL`) / SQLite (local development)
- **External APIs**:
  - **OpenStreetMap Nominatim**: Location search & geocoding
  - **OSRM / OpenRouteService**: Alternative driving routes & polyline geometry
  - **Open-Meteo**: 7-day hourly weather forecasts

---

## 3. System Architecture

```text
React + TypeScript (Vite)
   │  HTTP / JSON (REST API)
   ▼
Django REST Framework (backend/)
   ├── routing/       → Nominatim geocoding, OSRM/ORS routing, Haversine checkpoint interpolation
   ├── weather/       → Batched parallel Open-Meteo client, unit conversion, UTC ETA matching, caching
   ├── risk_engine/   → Wind/rain/snow thresholds, truck load rules, segment risk miles, lexicographical ranking
   └── trips/         → TripAnalysis persistence, 48h forecast snapshots, departure intelligence
```

---

## 4. Risk Classification Methodology

### Weather Thresholds

| Hazard | Low | Moderate | High | Severe | No Travel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Wind Speed (mph)** | `< 25` | `25 – 34.9` | `35 – 44.9` | `45 – 54.9` | `>= 55` |
| **Rainfall (in/hr)** | `< 0.10` | `0.10 – 0.25` | `> 0.25 & < 0.50` | `0.50 – 1.00` | `> 1.00` |
| **Snowfall (in/hr)** | `< 0.5` | `0.5 – 1.0` | `> 1.0 & < 2.0` | `2.0 – 3.0` | `> 3.0` |

### Truck Load-Based Wind Rules

- **Rule 1**: Wind `>= 55 mph` → **No Travel** for every truck regardless of load.
- **Rule 2**: Wind `45 – 54 mph` AND load `> 30,000 lb` → **No Travel**.
- **Rule 3**: Wind `35 – 44 mph` AND load `> 40,000 lb` → **Severe**.

### Weather Unit Conversions (`weather/services.py`)

Open-Meteo is queried in metric units (`wind_speed_unit=kmh`, `precipitation_unit=mm`) and converted explicitly:
- `mph = km/h * 0.621371192`
- `rain_in_hr = rain_mm / 25.4`
- `snow_in_hr = snowfall_cm / 2.54`

### Checkpoint ETA & Segment Risk Miles

- **Checkpoint ETA**: `Departure Time + Total Duration * (Checkpoint Distance / Total Route Distance)`
- **Segment Miles**: Each checkpoint covers the exact distance from the previous checkpoint (including any partial final segment to the destination), ensuring the sum of risk miles equals the total route distance.
- **Distance-Weighted Average Risk Score**: `sum(segment_miles * severity_score) / scored_miles`, where `Low=1`, `Moderate=2`, `High=3`, `Severe=4`, `No Travel=5`.

---

## 5. API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health/` | Backend & Open-Meteo connectivity status |
| `GET` | `/api/routing/geocode/?q=<query>` | Debounced location autocomplete |
| `POST` | `/api/trips/analyze/` | Full route, checkpoint, weather, and risk analysis |
| `GET` | `/api/trips/<uuid:trip_id>/` | Retrieve persisted trip analysis |
| `GET` | `/api/routes/<route_id>/checkpoints/?trip_id=<uuid>` | Retrieve checkpoints for a route |
| `POST` | `/api/routes/compare/` | Compare routes by `trip_id` or payload |
| `GET` | `/api/weather/forecast/?lat=...&lon=...&timestamp=...` | Single-point ETA weather lookup |

---

## 6. Local Setup & Running

### Backend (Django)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py test tests -v 2
python manage.py runserver 127.0.0.1:8000
```

### Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## 7. Environment Variables

### Backend (`backend/.env.example`)
- `SECRET_KEY` — Django secret key
- `DEBUG` — `True` for local dev, `False` in production
- `ALLOWED_HOSTS` — Comma-separated hostnames
- `DATABASE_URL` — PostgreSQL connection string (falls back to SQLite if unset)
- `CORS_ALLOWED_ORIGINS` — Frontend origin URLs
- `ORS_API_KEY` — Optional OpenRouteService key (uses OSRM if unset)
- `NOMINATIM_USER_AGENT` — User-Agent string for Nominatim requests
- `API_TIMEOUT_SECONDS` — External HTTP timeout (default `15`)
- `WEATHER_CACHE_TTL_SECONDS` — Cache TTL in seconds (default `900`)

### Frontend (`frontend/.env.example`)
- `VITE_API_BASE_URL` — Backend URL (e.g., `http://127.0.0.1:8000` or Render URL)

---

## 8. Deployment

- **Backend (Render)**: `render.yaml` and `backend/Procfile` are preconfigured for Gunicorn + PostgreSQL + WhiteNoise. During deployment, provide the frontend's full Vercel origin (for example, `https://your-project.vercel.app`) for `CORS_ALLOWED_ORIGINS`; add additional origins comma-separated. Render generates `SECRET_KEY` and supplies `DATABASE_URL`.
- **Frontend (Vercel)**: `frontend/vercel.json` is preconfigured for SPA routing. Set `VITE_API_BASE_URL` to the deployed Render backend URL in the Vercel project environment.
- **Weather provider**: Open-Meteo works without a key. Configure `WEATHERAPI_KEY` in Render if you want WeatherAPI as a fallback/provider instead.

---

## 9. Known Limitations

- Public Open-Meteo and Nominatim endpoints enforce hourly/per-second rate limits; STORMPATH AI caches responses and explicitly marks unavailable forecasts rather than fabricating data.
- Some highway corridors only have 1 or 2 viable driving alternatives in OSRM; the UI explicitly reports the number of available routes.
