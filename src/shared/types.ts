export interface Coords {
  lat: number;
  lng: number;
}

export interface GroundedSource {
  name: string;
  url: string;
}

export type NarrationTopic = "Buildings" | "Land & Nature" | "History" | "Local Landmark";

export type InterestFilter = "Everything" | "Buildings" | "Land & Nature" | "History";

export type StoryLength = "Brief" | "Standard" | "Rich";

export type VoiceId = "Kore" | "Charon" | "Zephyr" | "Fenrir" | "Puck";

export type DriveMode = "gps" | "simulate";

export type TriggerMode = "distance" | "time";

export type DistanceUnit = "mi" | "km";

export type AppView = "drive" | "log" | "preferences";

export interface TripLogEntry {
  id: string;
  title: string;
  topic: NarrationTopic;
  direction: string;
  regionName: string;
  script: string;
  sources: GroundedSource[];
  coordinates: Coords;
  generatedAt: number;
  saved: boolean;
  voice: VoiceId;
}

export interface DriverPreferences {
  autoNarrate: boolean;
  triggerMode: TriggerMode;
  triggerDistanceMiles: number;
  triggerIntervalSeconds: number;
  interest: InterestFilter;
  storyLength: StoryLength;
  voice: VoiceId;
  unit: DistanceUnit;
  playbackRate: number;
  browserVoiceFallback: boolean;
  theme: "dark" | "light";
}

export interface RoutePreset {
  id: string;
  name: string;
  corridor: string;
  region: string;
  defaultSpeedMph: number;
  waypoints: Coords[];
}

export const VOICE_OPTIONS: Array<{
  id: VoiceId;
  name: string;
  character: string;
}> = [
  { id: "Kore", name: "Kore", character: "Warm, calm road guide" },
  { id: "Charon", name: "Charon", character: "Measured documentary host" },
  { id: "Zephyr", name: "Zephyr", character: "Bright, curious companion" },
  { id: "Fenrir", name: "Fenrir", character: "Deep classic radio voice" },
  { id: "Puck", name: "Puck", character: "Upbeat conversational host" },
];

export const DEFAULT_PREFERENCES: DriverPreferences = {
  autoNarrate: true,
  triggerMode: "distance",
  triggerDistanceMiles: 2.0,
  triggerIntervalSeconds: 75,
  interest: "Everything",
  storyLength: "Standard",
  voice: "Kore",
  unit: "mi",
  playbackRate: 1.0,
  browserVoiceFallback: true,
  theme: "dark",
};
