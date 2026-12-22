import { Volume2 } from "lucide-react";
import {
  VOICE_OPTIONS,
  type DistanceUnit,
  type DriverPreferences,
  type InterestFilter,
  type StoryLength,
  type TriggerMode,
  type VoiceId,
} from "../shared/types";

interface PreferencesViewProps {
  preferences: DriverPreferences;
  onUpdate: (patch: Partial<DriverPreferences>) => void;
  onPreviewVoice: (voice: VoiceId) => void;
  previewingVoice: VoiceId | null;
}

const INTERESTS: InterestFilter[] = [
  "Everything",
  "Buildings",
  "Land & Nature",
  "History",
];

const LENGTHS: Array<{ id: StoryLength; desc: string }> = [
  { id: "Brief", desc: "~18s quick highlight" },
  { id: "Standard", desc: "~35s balanced story" },
  { id: "Rich", desc: "~60s deep dive" },
];

export function PreferencesView({
  preferences,
  onUpdate,
  onPreviewVoice,
  previewingVoice,
}: PreferencesViewProps) {
  return (
    <main className="flex-1 overflow-y-auto subtle-scroll bg-[#F4F3EF] dark:bg-[#0E1013]">
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
        <div className="border-b border-black/8 dark:border-white/8 pb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14171C] dark:text-[#F2F4F7]">
            Preferences
          </h1>
          <p className="text-sm text-[#5C6470] dark:text-[#98A0AD] mt-1">
            Tailor pacing, narrator voice, and display contrast for your drive.
          </p>
        </div>

        {/* Narration Pacing */}
        <section className="space-y-4 pb-8 border-b border-black/8 dark:border-white/8">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#14171C] dark:text-[#F2F4F7]">
                Hands-Free Auto-Narration
              </h2>
              <p className="text-sm text-[#5C6470] dark:text-[#98A0AD] mt-0.5">
                Automatically speak stories as you pass new areas while driving.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.autoNarrate}
              onClick={() => onUpdate({ autoNarrate: !preferences.autoNarrate })}
              className={`min-h-[36px] w-14 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                preferences.autoNarrate
                  ? "bg-[#E59536] justify-end"
                  : "bg-black/15 dark:bg-white/15 justify-start"
              }`}
            >
              <span className="w-7 h-7 rounded-full bg-white shadow-xs block" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
                Trigger cadence
              </label>
              <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
                {(["distance", "time"] as TriggerMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdate({ triggerMode: mode })}
                    className={`flex-1 min-h-[38px] rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                      preferences.triggerMode === mode
                        ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                        : "text-[#5C6470] dark:text-[#98A0AD]"
                    }`}
                  >
                    By {mode}
                  </button>
                ))}
              </div>
            </div>

            {preferences.triggerMode === "distance" ? (
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
                  Distance between stories
                </label>
                <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
                  {[1, 2, 5].map((miles) => (
                    <button
                      key={miles}
                      type="button"
                      onClick={() => onUpdate({ triggerDistanceMiles: miles })}
                      className={`flex-1 min-h-[38px] rounded-md text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                        preferences.triggerDistanceMiles === miles
                          ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                          : "text-[#5C6470] dark:text-[#98A0AD]"
                      }`}
                    >
                      {preferences.unit === "km"
                        ? `${(miles * 1.6).toFixed(miles === 1 ? 1 : 0)} km`
                        : `${miles} mi`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
                  Minutes between stories
                </label>
                <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
                  {[
                    { secs: 45, label: "45s" },
                    { secs: 75, label: "1.25m" },
                    { secs: 150, label: "2.5m" },
                  ].map((opt) => (
                    <button
                      key={opt.secs}
                      type="button"
                      onClick={() => onUpdate({ triggerIntervalSeconds: opt.secs })}
                      className={`flex-1 min-h-[38px] rounded-md text-xs font-mono-tabular font-medium transition-colors cursor-pointer ${
                        preferences.triggerIntervalSeconds === opt.secs
                          ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                          : "text-[#5C6470] dark:text-[#98A0AD]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Narrator Voice */}
        <section className="space-y-4 pb-8 border-b border-black/8 dark:border-white/8">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#14171C] dark:text-[#F2F4F7]">
              Narrator Voice
            </h2>
            <p className="text-sm text-[#5C6470] dark:text-[#98A0AD] mt-0.5">
              Choose the spoken voice for your road-trip stories.
            </p>
          </div>

          <div className="divide-y divide-black/6 dark:divide-white/6 border border-black/8 dark:border-white/8 rounded-xl bg-white dark:bg-[#14171D]">
            {VOICE_OPTIONS.map((v) => {
              const selected = preferences.voice === v.id;
              const isPreviewing = previewingVoice === v.id;
              return (
                <div
                  key={v.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    selected ? "bg-[#E59536]/8" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUpdate({ voice: v.id })}
                    className="flex-1 text-left cursor-pointer min-h-[44px] flex flex-col justify-center"
                  >
                    <span
                      className={`text-sm font-semibold ${
                        selected
                          ? "text-[#B86E16] dark:text-[#E59536]"
                          : "text-[#14171C] dark:text-[#F2F4F7]"
                      }`}
                    >
                      {v.name} {selected ? "· Active" : ""}
                    </span>
                    <span className="text-xs text-[#5C6470] dark:text-[#98A0AD]">
                      {v.character}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPreviewVoice(v.id)}
                    disabled={previewingVoice !== null}
                    className="min-h-[40px] px-3 rounded-lg border border-black/10 dark:border-white/12 text-xs font-medium text-[#14171C] dark:text-[#E5E8ED] flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isPreviewing ? "Playing..." : "Sample"}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <div>
              <p className="text-sm font-medium text-[#14171C] dark:text-[#F2F4F7]">
                Device speech fallback
              </p>
              <p className="text-xs text-[#5C6470] dark:text-[#98A0AD]">
                Read stories with your device voice if network audio is unavailable.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.browserVoiceFallback}
              onClick={() =>
                onUpdate({ browserVoiceFallback: !preferences.browserVoiceFallback })
              }
              className={`min-h-[36px] w-14 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                preferences.browserVoiceFallback
                  ? "bg-[#E59536] justify-end"
                  : "bg-black/15 dark:bg-white/15 justify-start"
              }`}
            >
              <span className="w-7 h-7 rounded-full bg-white shadow-xs block" />
            </button>
          </div>
        </section>

        {/* Content & Display */}
        <section className="space-y-5 pb-8 border-b border-black/8 dark:border-white/8">
          <h2 className="font-display text-lg font-semibold text-[#14171C] dark:text-[#F2F4F7]">
            Stories & Display
          </h2>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
              Default focus
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
              {INTERESTS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onUpdate({ interest: opt })}
                  className={`min-h-[40px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    preferences.interest === opt
                      ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                      : "text-[#5C6470] dark:text-[#98A0AD]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
              Story length
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LENGTHS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ storyLength: opt.id })}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer min-h-[56px] ${
                    preferences.storyLength === opt.id
                      ? "border-[#E59536] bg-[#E59536]/10"
                      : "border-black/10 dark:border-white/10 bg-white dark:bg-[#14171D]"
                  }`}
                >
                  <div className="text-sm font-semibold text-[#14171C] dark:text-[#F2F4F7]">
                    {opt.id}
                  </div>
                  <div className="text-xs text-[#5C6470] dark:text-[#98A0AD] mt-0.5">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
                Units
              </label>
              <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
                {(["mi", "km"] as DistanceUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdate({ unit: u })}
                    className={`flex-1 min-h-[38px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      preferences.unit === u
                        ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                        : "text-[#5C6470] dark:text-[#98A0AD]"
                    }`}
                  >
                    {u === "mi" ? "Miles (mph)" : "Kilometers (km/h)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] block">
                Dashboard appearance
              </label>
              <div className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg">
                {(["dark", "light"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onUpdate({ theme: t })}
                    className={`flex-1 min-h-[38px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      preferences.theme === t
                        ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                        : "text-[#5C6470] dark:text-[#98A0AD]"
                    }`}
                  >
                    {t === "dark" ? "Night Cockpit" : "Daylight Atlas"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quiet Safety & Terms Notice */}
        <footer className="text-xs leading-relaxed text-[#6B7280] dark:text-[#8E96A3] space-y-1.5">
          <p>
            Keep your eyes on the road. Mount your device safely and rely on audio
            narration rather than reading the screen while moving.
          </p>
          <p>
            Location access is used only while Live GPS is active to look up nearby
            landmarks and road names. Map and place features integrate Google Maps
            and are subject to the{" "}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#14171C] dark:hover:text-[#F2F4F7]"
            >
              Google Maps End User Terms
            </a>
            .
          </p>
        </footer>
      </div>
    </main>
  );
}
