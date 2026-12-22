import { useCallback, useEffect, useRef, useState } from "react";
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  Crosshair,
  Moon,
  Navigation,
  Play,
  Route as RouteIcon,
  Sun,
} from "lucide-react";
import type {
  Coords,
  DistanceUnit,
  DriveMode,
  RoutePreset,
  TripLogEntry,
} from "../shared/types";
import {
  formatCompass,
  formatCoords,
  formatDistance,
  formatSpeed,
} from "../utils/geo";

interface MapPanelProps {
  position: Coords;
  heading: number | null;
  speedMph: number | null;
  roadLabel: string;
  areaLabel: string;
  driveMode: DriveMode;
  onChangeDriveMode: (mode: DriveMode) => void;
  routePresets: RoutePreset[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string) => void;
  activeRouteWaypoints: Coords[];
  distanceDrivenMiles: number;
  isDriving: boolean;
  unit: DistanceUnit;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  gpsError: string | null;
  entries: TripLogEntry[];
  activeEntryId: string | null;
  onSelectEntry: (entry: TripLogEntry) => void;
  onScoutCoords: (coords: Coords) => void;
  isNarrating: boolean;
  simSpeedMultiplier: number;
  onChangeSimSpeed: (mult: number) => void;
}

function RoutePolyline({
  waypoints,
  visible,
  theme,
}: {
  waypoints: Coords[];
  visible: boolean;
  theme: "dark" | "light";
}) {
  const map = useMap();
  const polyRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;
    if (!polyRef.current) {
      polyRef.current = new google.maps.Polyline({
        map,
        geodesic: true,
        strokeColor: "#E59536",
        strokeOpacity: 0.78,
        strokeWeight: 4,
      });
    }
    polyRef.current.setOptions({
      path: visible ? waypoints : [],
      strokeColor: theme === "dark" ? "#E59536" : "#C9781A",
      strokeOpacity: visible ? 0.85 : 0,
    });
  }, [map, waypoints, visible, theme]);

  useEffect(() => {
    return () => {
      if (polyRef.current) {
        polyRef.current.setMap(null);
        polyRef.current = null;
      }
    };
  }, []);

  return null;
}

function CameraFollower({
  position,
  follow,
  recenterSignal,
}: {
  position: Coords;
  follow: boolean;
  recenterSignal: number;
}) {
  const map = useMap();
  const hasCenteredRef = useRef(false);
  const lastRecenterRef = useRef(recenterSignal);

  useEffect(() => {
    if (!map) return;
    if (!hasCenteredRef.current) {
      map.setCenter(position);
      map.setZoom(12);
      hasCenteredRef.current = true;
      return;
    }
    if (recenterSignal !== lastRecenterRef.current) {
      lastRecenterRef.current = recenterSignal;
      map.panTo(position);
      return;
    }
    if (follow) {
      map.panTo(position);
    }
  }, [map, position.lat, position.lng, follow, recenterSignal]);

  return null;
}

function LandmarkMarker({
  entry,
  isActive,
  onSelect,
}: {
  entry: TripLogEntry;
  isActive: boolean;
  onSelect: (entry: TripLogEntry) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const handleClick = useCallback(() => {
    setOpen(true);
    onSelect(entry);
  }, [entry, onSelect]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={entry.coordinates}
        title={entry.title}
        onClick={handleClick}
        zIndex={isActive ? 40 : 20}
      >
        <div
          className={`flex items-center justify-center rounded-full border-2 transition-transform duration-150 ${
            isActive
              ? "w-7 h-7 bg-[#E59536] border-[#111317] scale-110 shadow-md"
              : "w-5 h-5 bg-[#1D232C] border-[#E59536] hover:scale-110"
          }`}
        >
          <span
            className={`rounded-full ${
              isActive ? "w-2 h-2 bg-[#111317]" : "w-1.5 h-1.5 bg-[#E59536]"
            }`}
          />
        </div>
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setOpen(false)}
        >
          <div className="text-[#14171C] space-y-1">
            <p className="text-[11px] font-medium text-[#5C6470]">
              {entry.topic} · {entry.direction}
            </p>
            <p className="font-display font-semibold text-sm leading-snug">
              {entry.title}
            </p>
            <p className="text-xs text-[#434A54] line-clamp-3 leading-relaxed">
              {entry.script}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MapPanel({
  position,
  heading,
  speedMph,
  roadLabel,
  areaLabel,
  driveMode,
  onChangeDriveMode,
  routePresets,
  selectedRouteId,
  onSelectRoute,
  activeRouteWaypoints,
  distanceDrivenMiles,
  isDriving,
  unit,
  theme,
  onToggleTheme,
  gpsError,
  entries,
  activeEntryId,
  onSelectEntry,
  onScoutCoords,
  isNarrating,
  simSpeedMultiplier,
  onChangeSimSpeed,
}: MapPanelProps) {
  const apiStatus = useApiLoadingStatus();
  const [followCar, setFollowCar] = useState(true);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [showRoutesDrawer, setShowRoutesDrawer] = useState(false);

  const handleRecenter = () => {
    setFollowCar(true);
    setRecenterSignal((s) => s + 1);
  };

  const mapReady =
    apiStatus !== APILoadingStatus.FAILED &&
    apiStatus !== APILoadingStatus.AUTH_FAILURE;

  const hasApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  return (
    <section
      aria-label="Live driving map"
      className="relative w-full h-[46vh] sm:h-[52vh] lg:h-full bg-[#13171D] dark:bg-[#0B0D10] overflow-hidden"
    >
      {hasApiKey && mapReady ? (
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
          defaultCenter={position}
          defaultZoom={12}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          colorScheme={theme === "dark" ? "DARK" : "LIGHT"}
          onDragstart={() => setFollowCar(false)}
          onClick={(ev) => {
            const latLng = ev.detail?.latLng;
            if (latLng && typeof latLng.lat === "number" && typeof latLng.lng === "number") {
              onScoutCoords({ lat: latLng.lat, lng: latLng.lng });
            }
          }}
          style={{ width: "100%", height: "100%" }}
        >
          <CameraFollower
            position={position}
            follow={followCar}
            recenterSignal={recenterSignal}
          />
          <RoutePolyline
            waypoints={activeRouteWaypoints}
            visible={driveMode === "simulate"}
            theme={theme}
          />

          {/* Discovered landmark pins */}
          {entries.map((entry) => (
            <LandmarkMarker
              key={entry.id}
              entry={entry}
              isActive={entry.id === activeEntryId}
              onSelect={onSelectEntry}
            />
          ))}

          {/* Live vehicle marker */}
          <AdvancedMarker
            position={position}
            title="Current location"
            zIndex={60}
          >
            <div className="relative flex items-center justify-center w-11 h-11">
              <div
                className="w-9 h-9 rounded-full bg-[#14171C] border-2 border-[#F2F4F7] shadow-lg flex items-center justify-center transition-transform duration-300"
                style={{
                  transform: `rotate(${heading ?? 0}deg)`,
                }}
              >
                <Navigation
                  className="w-4 h-4 text-[#E59536] fill-[#E59536]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </AdvancedMarker>
        </GoogleMap>
      ) : (
        <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#12151B] text-[#E6E9EE]">
          <div className="max-w-sm space-y-2">
            <p className="font-display text-lg font-semibold">
              Live Map Unavailable
            </p>
            <p className="text-sm text-[#98A0AD]">
              {!hasApiKey
                ? "Google Maps key is not configured yet. Audio narration by coordinates still works."
                : "Could not load map tiles right now. Check your network or quota limits."}
            </p>
            <p className="font-mono-tabular text-xs text-[#98A0AD] pt-2">
              {formatCoords(position)}
            </p>
          </div>
        </div>
      )}

      {/* Top-left floating location & speedometer readout */}
      <div className="pointer-events-none absolute top-3 left-3 right-16 sm:top-4 sm:left-4 sm:right-auto max-w-md z-10">
        <div className="pointer-events-auto bg-white/92 dark:bg-[#111419]/92 backdrop-blur-md border border-black/10 dark:border-white/10 rounded-xl px-4 py-3 shadow-sm">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#14171C] dark:text-[#F2F4F7] truncate">
              {roadLabel || "Locating road..."}
            </h2>
            <span className="font-mono-tabular text-sm font-medium text-[#14171C] dark:text-[#F2F4F7] whitespace-nowrap shrink-0">
              {formatSpeed(speedMph, unit)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#555E6B] dark:text-[#9CA4B0]">
            <span className="truncate">{areaLabel || formatCoords(position)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {formatCompass(heading)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap">
              {formatDistance(distanceDrivenMiles, unit)}
            </span>
          </div>
          {gpsError && driveMode === "gps" && (
            <p className="mt-2 text-xs text-[#B45309] dark:text-[#F5B05C]">
              {gpsError}
            </p>
          )}
        </div>
      </div>

      {/* Top-right compact utility buttons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-col gap-2 z-10">
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter on car"
          aria-label="Recenter map on current location"
          className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center backdrop-blur-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59536] ${
            followCar
              ? "bg-white/92 dark:bg-[#111419]/92 border-[#E59536]/60 text-[#C9781A] dark:text-[#E59536]"
              : "bg-white/92 dark:bg-[#111419]/92 border-black/10 dark:border-white/10 text-[#3F4752] dark:text-[#C4CAD3] hover:text-[#14171C] dark:hover:text-white"
          }`}
        >
          <Crosshair className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === "dark" ? "Switch to Daylight Atlas" : "Switch to Night Cockpit"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center bg-white/92 dark:bg-[#111419]/92 backdrop-blur-md border border-black/10 dark:border-white/10 text-[#3F4752] dark:text-[#C4CAD3] hover:text-[#14171C] dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59536]"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Bottom-left drive source & corridor selector */}
      <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-auto z-10 flex flex-col items-start gap-2">
        {showRoutesDrawer && driveMode === "simulate" && (
          <div className="w-full sm:w-80 max-h-[55vh] overflow-y-auto subtle-scroll bg-white/95 dark:bg-[#111419]/95 backdrop-blur-md border border-black/10 dark:border-white/10 rounded-xl p-2 shadow-md space-y-1">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD]">
                Test Drive Corridors
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 4].map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => onChangeSimSpeed(mult)}
                    className={`px-2 py-1 text-xs font-mono-tabular rounded-md cursor-pointer transition-colors ${
                      simSpeedMultiplier === mult
                        ? "bg-[#E59536] text-[#111317] font-semibold"
                        : "text-[#5C6470] dark:text-[#98A0AD] hover:bg-black/5 dark:hover:bg-white/8"
                    }`}
                  >
                    {mult}x
                  </button>
                ))}
              </div>
            </div>
            {routePresets.map((route) => {
              const selected = route.id === selectedRouteId;
              return (
                <button
                  key={route.id}
                  type="button"
                  onClick={() => {
                    onSelectRoute(route.id);
                    setShowRoutesDrawer(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
                    selected
                      ? "bg-[#E59536]/15 text-[#14171C] dark:text-[#F2F4F7]"
                      : "hover:bg-black/5 dark:hover:bg-white/6 text-[#3F4752] dark:text-[#C4CAD3]"
                  }`}
                >
                  <div className="text-sm font-medium leading-tight">
                    {route.name}
                  </div>
                  <div className="text-xs text-[#5C6470] dark:text-[#98A0AD] mt-0.5">
                    {route.corridor}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Location source"
            className="flex items-center gap-1 p-1 bg-white/92 dark:bg-[#111419]/92 backdrop-blur-md border border-black/10 dark:border-white/10 rounded-xl"
          >
            <button
              type="button"
              onClick={() => {
                onChangeDriveMode("gps");
                setShowRoutesDrawer(false);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                driveMode === "gps"
                  ? "bg-[#E59536] text-[#111317] font-semibold"
                  : "text-[#555E6B] dark:text-[#9CA4B0] hover:text-[#14171C] dark:hover:text-white"
              }`}
            >
              Live GPS
            </button>
            <button
              type="button"
              onClick={() => onChangeDriveMode("simulate")}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                driveMode === "simulate"
                  ? "bg-[#E59536] text-[#111317] font-semibold"
                  : "text-[#555E6B] dark:text-[#9CA4B0] hover:text-[#14171C] dark:hover:text-white"
              }`}
            >
              Test Drive
            </button>
          </div>

          {driveMode === "simulate" && (
            <button
              type="button"
              onClick={() => setShowRoutesDrawer((v) => !v)}
              className="min-h-[44px] px-3.5 rounded-xl bg-white/92 dark:bg-[#111419]/92 backdrop-blur-md border border-black/10 dark:border-white/10 text-xs font-medium text-[#14171C] dark:text-[#ECEEF1] flex items-center gap-2 hover:border-[#E59536]/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RouteIcon className="w-3.5 h-3.5 text-[#E59536]" aria-hidden="true" />
              <span>
                {routePresets.find((r) => r.id === selectedRouteId)?.name || "Choose Route"}
              </span>
            </button>
          )}

          {isDriving && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#1D5E3C] dark:text-[#7ED3A5] bg-white/90 dark:bg-[#111419]/90 backdrop-blur-md px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 whitespace-nowrap">
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>{isNarrating ? "Updating story" : "Tracking"}</span>
            </span>
          )}
        </div>

        <p className="hidden sm:block text-[11px] text-[#3F4752] dark:text-[#B0B7C3] bg-white/80 dark:bg-[#111419]/80 backdrop-blur-sm px-2.5 py-1 rounded-md">
          Tap anywhere on the map to hear about that spot
        </p>
      </div>
    </section>
  );
}
