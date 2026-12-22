import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { AudioConsole } from "./components/AudioConsole";
import { Header } from "./components/Header";
import { MapPanel } from "./components/MapPanel";
import { PreferencesView } from "./components/PreferencesView";
import { TripLogView } from "./components/TripLogView";
import { ROUTE_PRESETS } from "./data/routes";
import {
  DEFAULT_PREFERENCES,
  VOICE_OPTIONS,
  type AppView,
  type Coords,
  type DriveMode,
  type DriverPreferences,
  type TripLogEntry,
  type VoiceId,
} from "./shared/types";
import { haversineMiles, interpolateWaypoints } from "./utils/geo";

const PREFS_KEY = "roadlore_prefs_v1";
const LOG_KEY = "roadlore_log_v1";

function loadPreferences(): DriverPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<DriverPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadTripLog(): TripLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

const PLAYBACK_RATES = [0.9, 1.0, 1.15, 1.25];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("drive");
  const [preferences, setPreferences] = useState<DriverPreferences>(loadPreferences);
  const [entries, setEntries] = useState<TripLogEntry[]>(loadTripLog);
  const [currentEntryId, setCurrentEntryId] = useState<string | null>(null);

  const [driveMode, setDriveMode] = useState<DriveMode>("simulate");
  const [selectedRouteId, setSelectedRouteId] = useState<string>(ROUTE_PRESETS[0].id);
  const [isDriving, setIsDriving] = useState(false);
  const [simSpeedMultiplier, setSimSpeedMultiplier] = useState(2);

  const initialRoute = ROUTE_PRESETS[0];
  const [position, setPosition] = useState<Coords>(initialRoute.waypoints[0]);
  const [heading, setHeading] = useState<number | null>(165);
  const [speedMph, setSpeedMph] = useState<number | null>(0);
  const [distanceDrivenMiles, setDistanceDrivenMiles] = useState(0);
  const [roadLabel, setRoadLabel] = useState(initialRoute.corridor.split("·")[0].trim());
  const [areaLabel, setAreaLabel] = useState(initialRoute.region);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [isNarrating, setIsNarrating] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewingVoice, setPreviewingVoice] = useState<VoiceId | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const audioCacheRef = useRef<Record<string, { base64: string; mimeType: string }>>({});
  const simDistanceRef = useRef(0);
  const lastNarratedPosRef = useRef<Coords | null>(null);
  const lastNarratedAtRef = useRef<number>(0);
  const lastGeocodePosRef = useRef<Coords | null>(null);
  const geocodeBlockedRef = useRef(false);
  const isNarratingRef = useRef(false);
  const isPlayingRef = useRef(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const activeRoute = useMemo(
    () => ROUTE_PRESETS.find((r) => r.id === selectedRouteId) ?? ROUTE_PRESETS[0],
    [selectedRouteId]
  );

  const currentEntry = useMemo(
    () => entries.find((e) => e.id === currentEntryId) ?? entries[0] ?? null,
    [entries, currentEntryId]
  );

  const voiceLabel = useMemo(
    () => VOICE_OPTIONS.find((v) => v.id === preferences.voice)?.name ?? preferences.voice,
    [preferences.voice]
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [preferences.theme]);

  // Persist preferences & trip log
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(0, 60)));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries]);

  // Keep mutable refs synchronized for timers & GPS callbacks
  useEffect(() => {
    isNarratingRef.current = isNarrating;
  }, [isNarrating]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Listen for global Google Maps quota events
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", handler);
    return () => window.removeEventListener("gmp-quota-exceeded", handler);
  }, []);

  // Create persistent audio element once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";

    const onTimeUpdate = () => setAudioCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () => setAudioDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setAudioCurrentTime(audio.duration || 0);
    };
    const onError = () => {
      setIsPlaying(false);
      setAudioNotice("Audio playback was interrupted.");
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Apply mute & playback rate to active audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
      audioRef.current.playbackRate = preferences.playbackRate;
    }
  }, [isMuted, preferences.playbackRate]);

  // Screen Wake Lock while actively driving
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    if (isDriving) {
      nav.wakeLock
        .request("screen")
        .then((lock) => {
          wakeLockRef.current = lock;
        })
        .catch(() => {
          // Ignore wake lock failures on unsupported browsers/frames
        });
    } else if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isDriving]);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) {
        setAudioNotice("Device voice playback is not supported in this browser.");
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = preferences.playbackRate;
      utterance.volume = isMuted ? 0 : 1;
      utterance.onstart = () => setIsPlaying(true);
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);
      window.speechSynthesis.speak(utterance);
      setAudioNotice("Playing with device voice.");
    },
    [isMuted, preferences.playbackRate]
  );

  const synthesizeAndPlay = useCallback(
    async (cacheKey: string, text: string, voice: VoiceId) => {
      stopAllAudio();
      setAudioNotice(null);
      setAudioCurrentTime(0);
      setAudioDuration(0);

      const fullCacheKey = `${cacheKey}:${voice}`;
      const cached = audioCacheRef.current[fullCacheKey];

      const playWavBase64 = (base64: string, mimeType: string) => {
        if (!audioRef.current) return;
        if (activeBlobUrlRef.current) {
          URL.revokeObjectURL(activeBlobUrlRef.current);
        }
        const url = base64ToBlobUrl(base64, mimeType);
        activeBlobUrlRef.current = url;
        audioRef.current.src = url;
        audioRef.current.playbackRate = preferences.playbackRate;
        audioRef.current.muted = isMuted;
        audioRef.current
          .play()
          .then(() => {
            setAudioNotice(null);
          })
          .catch(() => {
            setIsPlaying(false);
            setAudioNotice("Tap Play to hear the narration audio.");
          });
      };

      if (cached) {
        playWavBase64(cached.base64, cached.mimeType);
        return;
      }

      setIsSynthesizing(true);
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voice }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };

        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "Unable to generate narration audio.");
        }

        const mimeType = data.mimeType || "audio/wav";
        audioCacheRef.current[fullCacheKey] = { base64: data.audioBase64, mimeType };
        playWavBase64(data.audioBase64, mimeType);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Audio synthesis failed.";
        if (preferences.browserVoiceFallback) {
          setAudioNotice(`${msg} Using device voice instead.`);
          speakWithBrowserFallback(text);
        } else {
          setAudioNotice(msg);
        }
      } finally {
        setIsSynthesizing(false);
      }
    },
    [isMuted, preferences.browserVoiceFallback, preferences.playbackRate, speakWithBrowserFallback, stopAllAudio]
  );

  // Reverse geocode via server proxy (Geocoding REST v4)
  const updateRoadName = useCallback(async (coords: Coords, force = false) => {
    if (geocodeBlockedRef.current) return;
    if (!force && lastGeocodePosRef.current) {
      const moved = haversineMiles(lastGeocodePosRef.current, coords);
      if (moved < 0.35) return;
    }
    lastGeocodePosRef.current = coords;

    try {
      const res = await fetch(`/api/geocode?lat=${coords.lat}&lng=${coords.lng}`);
      if (res.status === 429) {
        geocodeBlockedRef.current = true;
        window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
        return;
      }
      if (res.status === 403) {
        geocodeBlockedRef.current = true;
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { roadLabel?: string; areaLabel?: string };
      if (data.roadLabel) setRoadLabel(data.roadLabel);
      if (data.areaLabel) setAreaLabel(data.areaLabel);
    } catch {
      // Non-blocking road nameplate lookup
    }
  }, []);

  const triggerNarration = useCallback(
    async (coords: Coords, opts?: { force?: boolean; currentHeading?: number | null; currentSpeed?: number | null }) => {
      if (isNarratingRef.current && !opts?.force) return;

      isNarratingRef.current = true;
      setIsNarrating(true);
      setErrorMessage(null);
      lastNarratedPosRef.current = coords;
      lastNarratedAtRef.current = Date.now();

      const avoidPlaces = entries.slice(0, 12).map((e) => e.title);

      try {
        const res = await fetch("/api/narrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: coords.lat,
            lng: coords.lng,
            heading: opts?.currentHeading ?? heading,
            speedMph: opts?.currentSpeed ?? speedMph,
            interest: preferences.interest,
            length: preferences.storyLength,
            areaHint: areaLabel,
            avoidPlaces,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          title?: string;
          topic?: TripLogEntry["topic"];
          direction?: string;
          regionName?: string;
          script?: string;
          sources?: TripLogEntry["sources"];
          coordinates?: Coords;
          generatedAt?: number;
          error?: string;
        };

        if (!res.ok || !data.script) {
          throw new Error(data.error || "Unable to fetch nearby narration.");
        }

        const entry: TripLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: data.title || "Along Your Route",
          topic: data.topic || "Local Landmark",
          direction: data.direction || "Passing nearby",
          regionName: data.regionName || areaLabel || "Open Road",
          script: data.script,
          sources: Array.isArray(data.sources) ? data.sources : [],
          coordinates: data.coordinates || coords,
          generatedAt: data.generatedAt || Date.now(),
          saved: false,
          voice: preferences.voice,
        };

        if (data.regionName) {
          setAreaLabel(data.regionName);
        }

        setEntries((prev) => [entry, ...prev].slice(0, 60));
        setCurrentEntryId(entry.id);

        await synthesizeAndPlay(entry.id, entry.script, preferences.voice);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not load story for this location.";
        setErrorMessage(msg);
      } finally {
        isNarratingRef.current = false;
        setIsNarrating(false);
      }
    },
    [areaLabel, entries, heading, preferences.interest, preferences.storyLength, preferences.voice, speedMph, synthesizeAndPlay]
  );

  // Auto-narration evaluator when location updates during drive
  const maybeAutoNarrate = useCallback(
    (nextPos: Coords, nextHeading: number | null, nextSpeed: number | null) => {
      if (!isDriving || !preferences.autoNarrate) return;
      if (isNarratingRef.current || isPlayingRef.current || isSynthesizing) return;

      const now = Date.now();
      const lastPos = lastNarratedPosRef.current;

      if (!lastPos) {
        void triggerNarration(nextPos, {
          currentHeading: nextHeading,
          currentSpeed: nextSpeed,
        });
        return;
      }

      if (preferences.triggerMode === "distance") {
        const moved = haversineMiles(lastPos, nextPos);
        if (moved >= preferences.triggerDistanceMiles) {
          void triggerNarration(nextPos, {
            currentHeading: nextHeading,
            currentSpeed: nextSpeed,
          });
        }
      } else {
        const elapsedSec = (now - lastNarratedAtRef.current) / 1000;
        if (elapsedSec >= preferences.triggerIntervalSeconds) {
          void triggerNarration(nextPos, {
            currentHeading: nextHeading,
            currentSpeed: nextSpeed,
          });
        }
      }
    },
    [isDriving, isSynthesizing, preferences.autoNarrate, preferences.triggerDistanceMiles, preferences.triggerIntervalSeconds, preferences.triggerMode, triggerNarration]
  );

  // Live GPS tracking effect
  useEffect(() => {
    if (driveMode !== "gps" || !isDriving) return;
    if (!("geolocation" in navigator)) {
      setGpsError("GPS is not supported in this browser. Switch to Test Drive to preview.");
      return;
    }

    setGpsError(null);
    let prevCoords: Coords | null = null;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next: Coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const mph =
          typeof pos.coords.speed === "number" && Number.isFinite(pos.coords.speed)
            ? Math.max(0, pos.coords.speed * 2.23694)
            : null;
        const hdg =
          typeof pos.coords.heading === "number" && Number.isFinite(pos.coords.heading)
            ? pos.coords.heading
            : null;

        setPosition(next);
        if (hdg !== null) setHeading(hdg);
        if (mph !== null) setSpeedMph(mph);

        if (prevCoords) {
          const step = haversineMiles(prevCoords, next);
          if (step > 0.005 && step < 2) {
            setDistanceDrivenMiles((d) => d + step);
          }
        }
        prevCoords = next;

        void updateRoadName(next);
        maybeAutoNarrate(next, hdg, mph);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location permission denied. Switch to Test Drive or allow GPS in your browser.");
        } else {
          setGpsError("Waiting for GPS signal. You can also try Test Drive.");
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 12000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [driveMode, isDriving, maybeAutoNarrate, updateRoadName]);

  // Simulated Test Drive corridor loop
  useEffect(() => {
    if (driveMode !== "simulate" || !isDriving) {
      if (driveMode === "simulate") setSpeedMph(0);
      return;
    }

    const tickMs = 250;
    const baseSpeedMph = activeRoute.defaultSpeedMph;
    const effectiveMph = baseSpeedMph * simSpeedMultiplier;
    const milesPerTick = (effectiveMph / 3600) * (tickMs / 1000);

    const timer = window.setInterval(() => {
      simDistanceRef.current += milesPerTick;
      const sample = interpolateWaypoints(activeRoute.waypoints, simDistanceRef.current);

      if (sample.finished) {
        simDistanceRef.current = 0;
        lastNarratedPosRef.current = null;
        setDistanceDrivenMiles(0);
        setIsDriving(false);
        setSpeedMph(0);
        return;
      }

      setPosition(sample.position);
      setHeading(sample.heading);
      setSpeedMph(baseSpeedMph);
      setDistanceDrivenMiles(simDistanceRef.current);

      void updateRoadName(sample.position);
      maybeAutoNarrate(sample.position, sample.heading, baseSpeedMph);
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [activeRoute, driveMode, isDriving, maybeAutoNarrate, simSpeedMultiplier, updateRoadName]);

  const handleSelectRoute = useCallback(
    (routeId: string) => {
      const next = ROUTE_PRESETS.find((r) => r.id === routeId);
      if (!next) return;
      setSelectedRouteId(routeId);
      simDistanceRef.current = 0;
      lastNarratedPosRef.current = null;
      lastGeocodePosRef.current = null;
      setDistanceDrivenMiles(0);
      setPosition(next.waypoints[0]);
      setRoadLabel(next.corridor.split("·")[0].trim());
      setAreaLabel(next.region);
      void updateRoadName(next.waypoints[0], true);
      if (isDriving) {
        void triggerNarration(next.waypoints[0], { force: true });
      }
    },
    [isDriving, triggerNarration, updateRoadName]
  );

  const handleToggleDrive = useCallback(() => {
    setIsDriving((prev) => {
      const next = !prev;
      if (next && !lastNarratedPosRef.current && preferences.autoNarrate) {
        void triggerNarration(position, { force: false });
      }
      if (!next) {
        setSpeedMph(0);
      }
      return next;
    });
  }, [position, preferences.autoNarrate, triggerNarration]);

  const handleTogglePlay = useCallback(() => {
    if (!currentEntry) return;
    const audio = audioRef.current;
    if (isPlaying) {
      if (audio && !audio.paused) {
        audio.pause();
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.pause();
      }
      setIsPlaying(false);
    } else if (audio && audio.src) {
      if (audio.ended) audio.currentTime = 0;
      audio
        .play()
        .catch(() => {
          void synthesizeAndPlay(currentEntry.id, currentEntry.script, preferences.voice);
        });
    } else if ("speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
    } else {
      void synthesizeAndPlay(currentEntry.id, currentEntry.script, preferences.voice);
    }
  }, [currentEntry, isPlaying, preferences.voice, synthesizeAndPlay]);

  const handleReplay = useCallback(() => {
    if (!currentEntry) return;
    const audio = audioRef.current;
    if (audio && audio.src && activeBlobUrlRef.current) {
      audio.currentTime = 0;
      audio
        .play()
        .catch(() => {
          void synthesizeAndPlay(currentEntry.id, currentEntry.script, preferences.voice);
        });
    } else {
      void synthesizeAndPlay(currentEntry.id, currentEntry.script, preferences.voice);
    }
  }, [currentEntry, preferences.voice, synthesizeAndPlay]);

  const handleSelectEntry = useCallback(
    (entry: TripLogEntry) => {
      setCurrentEntryId(entry.id);
      setActiveView("drive");
      void synthesizeAndPlay(entry.id, entry.script, entry.voice || preferences.voice);
    },
    [preferences.voice, synthesizeAndPlay]
  );

  const handleToggleSave = useCallback((id: string) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, saved: !e.saved } : e)));
  }, []);

  const handleDeleteEntry = useCallback(
    (id: string) => {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        if (currentEntryId === id) {
          setCurrentEntryId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [currentEntryId]
  );

  const handlePreviewVoice = useCallback(
    async (voice: VoiceId) => {
      setPreviewingVoice(voice);
      try {
        await synthesizeAndPlay(
          `preview-${voice}`,
          "Just ahead on your right, a century-old stone bridge spans the river gorge carved millions of years ago.",
          voice
        );
      } finally {
        setPreviewingVoice(null);
      }
    },
    [synthesizeAndPlay]
  );

  const handleScoutCoords = useCallback(
    (coords: Coords) => {
      if (!isDriving) {
        setPosition(coords);
      }
      void updateRoadName(coords, true);
      void triggerNarration(coords, { force: true });
    },
    [isDriving, triggerNarration, updateRoadName]
  );

  const handleCyclePlaybackRate = useCallback(() => {
    setPreferences((prev) => {
      const idx = PLAYBACK_RATES.indexOf(prev.playbackRate);
      const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      return { ...prev, playbackRate: nextRate };
    });
  }, []);

  const handleSeekAudio = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    audio.currentTime = ratio * audio.duration;
  }, []);

  const handleUpdatePreferences = useCallback((patch: Partial<DriverPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

  return (
    <APIProvider apiKey={mapsApiKey} language="en" region="US">
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F4F3EF] dark:bg-[#0E1013] text-[#14171C] dark:text-[#ECEEF1]">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm shrink-0">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{" "}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{" "}
              for instructions to update your account.
            </span>
          </div>
        )}

        <Header
          activeView={activeView}
          onChangeView={setActiveView}
          isDriving={isDriving}
          onToggleDrive={handleToggleDrive}
          tripCount={entries.length}
        />

        {activeView === "drive" && (
          <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_460px] overflow-y-auto lg:overflow-hidden">
            <MapPanel
              position={position}
              heading={heading}
              speedMph={speedMph}
              roadLabel={roadLabel}
              areaLabel={areaLabel}
              driveMode={driveMode}
              onChangeDriveMode={(mode) => {
                setDriveMode(mode);
                setGpsError(null);
                if (mode === "simulate") {
                  setPosition(activeRoute.waypoints[0]);
                  simDistanceRef.current = 0;
                  setRoadLabel(activeRoute.corridor.split("·")[0].trim());
                  setAreaLabel(activeRoute.region);
                }
              }}
              routePresets={ROUTE_PRESETS}
              selectedRouteId={selectedRouteId}
              onSelectRoute={handleSelectRoute}
              activeRouteWaypoints={activeRoute.waypoints}
              distanceDrivenMiles={distanceDrivenMiles}
              isDriving={isDriving}
              unit={preferences.unit}
              theme={preferences.theme}
              onToggleTheme={() =>
                handleUpdatePreferences({
                  theme: preferences.theme === "dark" ? "light" : "dark",
                })
              }
              gpsError={gpsError}
              entries={entries}
              activeEntryId={currentEntry?.id ?? null}
              onSelectEntry={handleSelectEntry}
              onScoutCoords={handleScoutCoords}
              isNarrating={isNarrating}
              simSpeedMultiplier={simSpeedMultiplier}
              onChangeSimSpeed={setSimSpeedMultiplier}
            />

            <AudioConsole
              currentEntry={currentEntry}
              recentEntries={entries}
              isNarrating={isNarrating}
              isSynthesizing={isSynthesizing}
              isPlaying={isPlaying}
              audioCurrentTime={audioCurrentTime}
              audioDuration={audioDuration}
              isMuted={isMuted}
              playbackRate={preferences.playbackRate}
              audioNotice={audioNotice}
              errorMessage={errorMessage}
              interest={preferences.interest}
              onChangeInterest={(interest) => handleUpdatePreferences({ interest })}
              storyLength={preferences.storyLength}
              onChangeStoryLength={(storyLength) =>
                handleUpdatePreferences({ storyLength })
              }
              autoNarrate={preferences.autoNarrate}
              onToggleAutoNarrate={() =>
                handleUpdatePreferences({ autoNarrate: !preferences.autoNarrate })
              }
              onTogglePlay={handleTogglePlay}
              onReplay={handleReplay}
              onNextStory={() => void triggerNarration(position, { force: true })}
              onToggleMute={() => setIsMuted((m) => !m)}
              onCyclePlaybackRate={handleCyclePlaybackRate}
              onToggleSave={handleToggleSave}
              onSelectEntry={handleSelectEntry}
              onSeekAudio={handleSeekAudio}
              onDismissError={() => setErrorMessage(null)}
              voiceLabel={voiceLabel}
            />
          </main>
        )}

        {activeView === "log" && (
          <TripLogView
            entries={entries}
            currentPosition={position}
            unit={preferences.unit}
            onPlayEntry={handleSelectEntry}
            onToggleSave={handleToggleSave}
            onDeleteEntry={handleDeleteEntry}
            onClearAll={() => {
              setEntries([]);
              setCurrentEntryId(null);
            }}
            onStartListening={() => setActiveView("drive")}
          />
        )}

        {activeView === "preferences" && (
          <PreferencesView
            preferences={preferences}
            onUpdate={handleUpdatePreferences}
            onPreviewVoice={(v) => void handlePreviewVoice(v)}
            previewingVoice={previewingVoice}
          />
        )}
      </div>
    </APIProvider>
  );
}
