import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { LoginPage } from "./components/auth/LoginPage";
import { TripForm } from "./components/trip/TripForm";
import { RouteMap } from "./components/map/RouteMap";
import { ForecastSlider } from "./components/analytics/ForecastSlider";
import { RiskSummary } from "./components/analytics/RiskSummary";
import { RiskTimeline } from "./components/analytics/RiskTimeline";
import { RouteComparison } from "./components/analytics/RouteComparison";
import { DepartureIntelligencePanel } from "./components/analytics/DepartureIntelligencePanel";
import { CorridorAdvisoryBanner } from "./components/analytics/CorridorAdvisoryBanner";
import { LoadSimulatorPanel } from "./components/analytics/LoadSimulatorPanel";
import { WeatherProfilePanel } from "./components/analytics/WeatherProfilePanel";
import { TripAnalysisPanel } from "./components/analytics/TripAnalysisPanel";
import { analyzeTrip, fetchHealthStatus } from "./services/api";
import type {
  Checkpoint,
  HealthStatus,
  NavSection,
  TripAnalysisResponse,
  TripAnalyzePayload,
} from "./types/stormpath";

const LOADING_STAGES = [
  "GEOCODING CORRIDOR...",
  "COMPUTING ALTERNATIVE ROUTES...",
  "SAMPLING CHECKPOINTS...",
  "FETCHING ETA WEATHER...",
  "RUNNING LOAD RISK ENGINE...",
];

export function App() {
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem("stormpath_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [activeSection, setActiveSection] =
    useState<NavSection>("command-center");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [analysis, setAnalysis] = useState<TripAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [forecastOffsetHours, setForecastOffsetHours] = useState<number>(0);
  const [highlightedCheckpointId, setHighlightedCheckpointId] = useState<
    string | null
  >(null);

  useEffect(() => {
    fetchHealthStatus()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (!loading) {
      setStageIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setStageIndex((prev) =>
        prev < LOADING_STAGES.length - 1 ? prev + 1 : prev
      );
    }, 1100);
    return () => clearInterval(timer);
  }, [loading]);

  const handleAnalyze = async (payload: TripAnalyzePayload) => {
    setLoading(true);
    setError(null);
    setHighlightedCheckpointId(null);
    setForecastOffsetHours(0);

    try {
      const result = await analyzeTrip(payload);
      setAnalysis(result);
      setSelectedRouteId(result.recommended_route?.recommended_route_id || null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to analyze trip. Please check backend connectivity."
      );
    } finally {
      setLoading(false);
    }
  };

  const activeRoute = useMemo(() => {
    if (!analysis || analysis.routes.length === 0) return null;
    return (
      analysis.routes.find((r) => r.id === selectedRouteId) ||
      analysis.routes.find(
        (r) => r.id === analysis.recommended_route.recommended_route_id
      ) ||
      analysis.routes[0]
    );
  }, [analysis, selectedRouteId]);

  const handleSelectCheckpoint = (cp: Checkpoint) => {
    setSelectedRouteId(cp.route_id);
    setHighlightedCheckpointId(cp.checkpoint_id);
  };

  const handleLogin = (loggedInUser: {
    name: string;
    email: string;
    role: string;
  }) => {
    setUser(loggedInUser);
    setActiveSection("command-center");
    try {
      localStorage.setItem("stormpath_user", JSON.stringify(loggedInUser));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    setUser(null);
    try {
      localStorage.removeItem("stormpath_user");
    } catch {
      // ignore storage errors
    }
  };

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  const isDriver = user.role === "Lead Driver";

  return (
    <div className="min-h-screen bg-[#F4EFE3] text-[#18120E] flex">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        hasResults={Boolean(analysis)}
        userRole={user.role}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          health={health}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          user={user}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-4 lg:p-6 space-y-5 overflow-y-auto">
          {/* Editorial Manifesto Masthead */}
          <div className="border-b-[1.5px] border-[#18120E] pb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#BA491B]">
                {isDriver
                  ? "CAB NAVIGATION // LEAD DRIVER MODE"
                  : "CORRIDOR RISK DISPATCH // FLEET OPS"}
              </div>
              <h1 className="text-2xl sm:text-3xl leading-tight mt-1">
                {isDriver ? (
                  <>
                    <span className="font-display text-[#18120E]">
                      Drive the{" "}
                    </span>
                    <span className="font-display text-[#1C5D3B]">Safe</span>
                    <span className="font-display text-[#18120E]"> </span>
                    <span className="font-editorial italic text-3xl sm:text-4xl text-[#BA491B]">
                      Corridor.
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-[#18120E]">
                      Route the{" "}
                    </span>
                    <span className="font-display text-[#BA491B]">Storm</span>
                    <span className="font-display text-[#18120E]">, Not </span>
                    <span className="font-editorial italic text-3xl sm:text-4xl text-[#1C5D3B]">
                      Into It.
                    </span>
                  </>
                )}
              </h1>
            </div>
            <p className="font-editorial italic text-base text-[#574D3F] max-w-md">
              {isDriver
                ? "Live cab speed advisories, checkpoint hazard alerts, and turn-by-turn storm avoidance."
                : "Real-time alternative freight corridors, ETA-matched weather forecasts, and load-adjusted wind safety rules."}
            </p>
          </div>

          {error && (
            <div className="bg-[#7F1D1D] text-[#FAF6EC] border-[1.5px] border-[#18120E] shadow-[3px_3px_0_#18120E] px-4 py-3 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Command Center */}
          {activeSection === "command-center" && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                <div className="xl:col-span-4 space-y-5">
                  <TripForm
                    onSubmit={handleAnalyze}
                    loading={loading}
                    loadingStage={LOADING_STAGES[stageIndex]}
                  />
                  {analysis && (
                    <RiskSummary
                      recommendation={analysis.recommended_route}
                      routes={analysis.routes}
                      limitationNote={
                        analysis.trip_summary.routing_limitation_note
                      }
                    />
                  )}
                </div>

                <div className="xl:col-span-8 space-y-4">
                  <RouteMap
                    origin={analysis?.trip_summary.origin}
                    destination={analysis?.trip_summary.destination}
                    routes={analysis?.routes || []}
                    selectedRouteId={selectedRouteId}
                    onSelectRoute={setSelectedRouteId}
                    forecastOffsetHours={forecastOffsetHours}
                    highlightedCheckpointId={highlightedCheckpointId}
                  />

                  {analysis && (
                    <ForecastSlider
                      offsets={analysis.trip_summary.forecast_slider_hours}
                      selectedOffset={forecastOffsetHours}
                      onChangeOffset={setForecastOffsetHours}
                      departureIso={analysis.trip_summary.departure_datetime}
                    />
                  )}
                </div>
              </div>

              {analysis && activeRoute && (
                <>
                  <CorridorAdvisoryBanner
                    route={activeRoute}
                    forecastOffsetHours={forecastOffsetHours}
                    onLocateCheckpoint={handleSelectCheckpoint}
                  />
                  {!isDriver && (
                    <LoadSimulatorPanel
                      route={activeRoute}
                      tripSummary={analysis.trip_summary}
                      forecastOffsetHours={forecastOffsetHours}
                    />
                  )}
                  <RiskTimeline
                    route={activeRoute}
                    forecastOffsetHours={forecastOffsetHours}
                    highlightedCheckpointId={highlightedCheckpointId}
                    onSelectCheckpoint={handleSelectCheckpoint}
                  />
                </>
              )}
            </motion.div>
          )}

          {/* Weather Intelligence Map View */}
          {activeSection === "weather-map" && (
            <div className="space-y-4">
              <RouteMap
                origin={analysis?.trip_summary.origin}
                destination={analysis?.trip_summary.destination}
                routes={analysis?.routes || []}
                selectedRouteId={selectedRouteId}
                onSelectRoute={setSelectedRouteId}
                forecastOffsetHours={forecastOffsetHours}
                highlightedCheckpointId={highlightedCheckpointId}
                heightClass="h-[520px]"
              />
              {analysis && activeRoute && (
                <>
                  <ForecastSlider
                    offsets={analysis.trip_summary.forecast_slider_hours}
                    selectedOffset={forecastOffsetHours}
                    onChangeOffset={setForecastOffsetHours}
                    departureIso={analysis.trip_summary.departure_datetime}
                  />
                  <WeatherProfilePanel
                    route={activeRoute}
                    offsets={analysis.trip_summary.forecast_slider_hours}
                    selectedOffset={forecastOffsetHours}
                    onChangeOffset={setForecastOffsetHours}
                  />
                </>
              )}
            </div>
          )}

          {/* Route Intelligence View */}
          {activeSection === "route-intelligence" && (
            <div className="space-y-5">
              {analysis && activeRoute ? (
                <>
                  <RiskSummary
                    recommendation={analysis.recommended_route}
                    routes={analysis.routes}
                    limitationNote={
                      analysis.trip_summary.routing_limitation_note
                    }
                  />
                  <DepartureIntelligencePanel
                    intelligence={analysis.departure_intelligence}
                  />
                  <RiskTimeline
                    route={activeRoute}
                    forecastOffsetHours={forecastOffsetHours}
                    highlightedCheckpointId={highlightedCheckpointId}
                    onSelectCheckpoint={(cp) => {
                      handleSelectCheckpoint(cp);
                      setActiveSection("command-center");
                    }}
                  />
                </>
              ) : (
                <EmptyAnalysisPrompt
                  onGoHome={() => setActiveSection("command-center")}
                />
              )}
            </div>
          )}

          {/* Route Comparison View */}
          {activeSection === "route-comparison" && (
            <div>
              {analysis ? (
                <RouteComparison
                  routes={analysis.routes}
                  recommendedRouteId={
                    analysis.recommended_route.recommended_route_id
                  }
                  selectedRouteId={selectedRouteId}
                  onSelectRoute={(id) => {
                    setSelectedRouteId(id);
                    setActiveSection("command-center");
                  }}
                />
              ) : (
                <EmptyAnalysisPrompt
                  onGoHome={() => setActiveSection("command-center")}
                />
              )}
            </div>
          )}

          {/* Trip Analysis View */}
          {activeSection === "trip-analysis" && (
            <div>
              {analysis && activeRoute ? (
                <TripAnalysisPanel
                  routes={analysis.routes}
                  selectedRoute={activeRoute}
                  forecastOffsetHours={forecastOffsetHours}
                  onSelectCheckpoint={(cp) => {
                    handleSelectCheckpoint(cp);
                    setActiveSection("command-center");
                  }}
                />
              ) : (
                <EmptyAnalysisPrompt
                  onGoHome={() => setActiveSection("command-center")}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const EmptyAnalysisPrompt: React.FC<{ onGoHome: () => void }> = ({
  onGoHome,
}) => (
  <div className="brutal-card-light p-8 text-center max-w-md mx-auto mt-12">
    <h3 className="font-display text-base text-[#18120E]">
      No Active Route Analysis
    </h3>
    <p className="font-editorial italic text-base text-[#574D3F] mt-1.5 mb-4">
      Run a trip analysis from the Command Center to inspect route comparisons,
      weather timelines, and departure intelligence.
    </p>
    <button
      type="button"
      onClick={onGoHome}
      className="brutal-btn px-4 py-2 font-mono font-bold text-xs uppercase tracking-wider cursor-pointer"
    >
      Go to Command Center →
    </button>
  </div>
);

export default App;
