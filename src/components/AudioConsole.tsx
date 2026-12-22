import { useEffect, useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { TOPIC_ARTWORK } from "../data/routes";
import type {
  InterestFilter,
  StoryLength,
  TripLogEntry,
} from "../shared/types";
import { formatDuration } from "../utils/geo";

interface AudioConsoleProps {
  currentEntry: TripLogEntry | null;
  recentEntries: TripLogEntry[];
  isNarrating: boolean;
  isSynthesizing: boolean;
  isPlaying: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  isMuted: boolean;
  playbackRate: number;
  audioNotice: string | null;
  errorMessage: string | null;
  interest: InterestFilter;
  onChangeInterest: (val: InterestFilter) => void;
  storyLength: StoryLength;
  onChangeStoryLength: (val: StoryLength) => void;
  autoNarrate: boolean;
  onToggleAutoNarrate: () => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onNextStory: () => void;
  onToggleMute: () => void;
  onCyclePlaybackRate: () => void;
  onToggleSave: (id: string) => void;
  onSelectEntry: (entry: TripLogEntry) => void;
  onSeekAudio: (ratio: number) => void;
  onDismissError: () => void;
  voiceLabel: string;
}

const INTEREST_OPTIONS: InterestFilter[] = [
  "Everything",
  "Buildings",
  "Land & Nature",
  "History",
];

const LENGTH_OPTIONS: StoryLength[] = ["Brief", "Standard", "Rich"];

export function AudioConsole({
  currentEntry,
  recentEntries,
  isNarrating,
  isSynthesizing,
  isPlaying,
  audioCurrentTime,
  audioDuration,
  isMuted,
  playbackRate,
  audioNotice,
  errorMessage,
  interest,
  onChangeInterest,
  storyLength,
  onChangeStoryLength,
  autoNarrate,
  onToggleAutoNarrate,
  onTogglePlay,
  onReplay,
  onNextStory,
  onToggleMute,
  onCyclePlaybackRate,
  onToggleSave,
  onSelectEntry,
  onSeekAudio,
  onDismissError,
  voiceLabel,
}: AudioConsoleProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const artworkSrc = currentEntry
    ? TOPIC_ARTWORK[currentEntry.topic] || TOPIC_ARTWORK.idle
    : TOPIC_ARTWORK.idle;

  useEffect(() => {
    setImgFailed(false);
  }, [artworkSrc]);

  const progressPct =
    audioDuration > 0 ? Math.min(100, (audioCurrentTime / audioDuration) * 100) : 0;

  return (
    <aside
      aria-label="Audio narration controls"
      className="w-full lg:h-full flex flex-col bg-[#FAF9F6] dark:bg-[#13161B] border-t lg:border-t-0 lg:border-l border-black/8 dark:border-white/8 overflow-hidden"
    >
      <div className="flex-1 overflow-y-auto subtle-scroll">
        {/* Visual Hero Header */}
        <div className="relative h-44 sm:h-48 lg:h-52 w-full overflow-hidden bg-[#1A1F27]">
          {!imgFailed ? (
            <img
              key={artworkSrc}
              src={artworkSrc}
              alt={currentEntry ? `${currentEntry.topic} scenery` : "Open scenic highway at dawn"}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center transition-opacity duration-300"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1C222B] via-[#13171D] to-[#3A2B18]" />
          )}

          {/* Measured readability scrim */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0E1013]/92 via-[#0E1013]/45 to-transparent"
          />

          <div className="absolute bottom-0 left-0 right-0 p-5 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E59536] truncate">
                {isNarrating
                  ? "Scanning surroundings..."
                  : currentEntry
                    ? `${currentEntry.topic} · ${currentEntry.direction}`
                    : "Ready for the road"}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F4F5F7] leading-tight mt-1 line-clamp-2">
                {currentEntry ? currentEntry.title : "Listen to what you pass"}
              </h1>
            </div>

            {currentEntry && (
              <button
                type="button"
                onClick={() => onToggleSave(currentEntry.id)}
                aria-label={currentEntry.saved ? "Remove from saved stops" : "Save stop"}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-black/45 backdrop-blur-sm border border-white/15 text-white hover:bg-black/65 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59536]"
              >
                <Bookmark
                  className={`w-4 h-4 ${
                    currentEntry.saved ? "fill-[#E59536] text-[#E59536]" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-900 dark:text-red-200"
            >
              <p className="leading-relaxed">{errorMessage}</p>
              <button
                type="button"
                onClick={onDismissError}
                className="font-semibold underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Audio Status / Notice */}
          {(isSynthesizing || audioNotice) && (
            <div className="flex items-center justify-between text-xs text-[#555E6B] dark:text-[#9CA4B0]">
              <span>
                {isSynthesizing
                  ? `Preparing spoken audio (${voiceLabel})...`
                  : audioNotice}
              </span>
            </div>
          )}

          {/* Narration Script */}
          <div className="space-y-3">
            {currentEntry ? (
              <>
                <div className="flex items-center gap-2 text-xs text-[#5C6470] dark:text-[#98A0AD]">
                  <span>{currentEntry.regionName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{voiceLabel} voice</span>
                </div>
                <p className="text-[15px] leading-[1.68] text-[#1F242C] dark:text-[#E2E5EB]">
                  {currentEntry.script}
                </p>
                {currentEntry.sources.length > 0 && (
                  <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                    <span className="text-[#6B7280] dark:text-[#8E96A3]">
                      On Google Maps:
                    </span>
                    {currentEntry.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#B86E16] dark:text-[#E59536] hover:underline font-medium"
                      >
                        <span className="truncate max-w-[180px]">{src.name}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-[15px] leading-[1.65] text-[#4B5563] dark:text-[#AEB5C2]">
                Start Live GPS or a Test Drive corridor on the map, or tap{" "}
                <strong className="font-semibold text-[#14171C] dark:text-[#F2F4F7]">
                  Narrate Nearby
                </strong>{" "}
                below to hear a spoken story about the buildings, landforms, and
                local history around your current position.
              </p>
            )}
          </div>

          {/* Interactive Focus & Length Filters */}
          <div className="pt-4 border-t border-black/8 dark:border-white/8 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD]">
                Focus
              </span>
              <button
                type="button"
                onClick={onToggleAutoNarrate}
                className={`text-xs font-medium px-2.5 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  autoNarrate
                    ? "text-[#1D5E3C] dark:text-[#7ED3A5] bg-[#1D5E3C]/10 dark:bg-[#7ED3A5]/12"
                    : "text-[#5C6470] dark:text-[#98A0AD] bg-black/5 dark:bg-white/6"
                }`}
              >
                {autoNarrate ? "Auto-narrate on" : "Auto-narrate off"}
              </button>
            </div>

            <div
              role="group"
              aria-label="Narration focus"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg"
            >
              {INTEREST_OPTIONS.map((opt) => {
                const active = interest === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onChangeInterest(opt)}
                    className={`min-h-[36px] px-2 rounded-md text-xs font-medium whitespace-nowrap truncate transition-colors cursor-pointer ${
                      active
                        ? "bg-white dark:bg-[#242933] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                        : "text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-white"
                    }`}
                  >
                    {opt === "Land & Nature" ? "Land" : opt}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs font-medium text-[#5C6470] dark:text-[#98A0AD]">
                Story length
              </span>
              <div
                role="group"
                aria-label="Story length"
                className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg"
              >
                {LENGTH_OPTIONS.map((opt) => {
                  const active = storyLength === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onChangeStoryLength(opt)}
                      className={`min-h-[32px] px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-white dark:bg-[#242933] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                          : "text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-white"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Stops Passed */}
          {recentEntries.length > 0 && (
            <div className="pt-4 border-t border-black/8 dark:border-white/8 space-y-2">
              <h2 className="font-display text-sm font-semibold text-[#14171C] dark:text-[#F2F4F7]">
                Recently Passed
              </h2>
              <div className="divide-y divide-black/6 dark:divide-white/6">
                {recentEntries.slice(0, 4).map((entry) => {
                  const isCurrent = currentEntry?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectEntry(entry)}
                      className={`w-full text-left py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:opacity-100 ${
                        isCurrent ? "opacity-100" : "opacity-80"
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            isCurrent
                              ? "text-[#B86E16] dark:text-[#E59536]"
                              : "text-[#14171C] dark:text-[#E5E8ED]"
                          }`}
                        >
                          {entry.title}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-[#8E96A3] truncate">
                          {entry.topic} · {entry.regionName}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#6B7280] dark:text-[#8E96A3] shrink-0">
                        {new Date(entry.generatedAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Audio Transport Bar (Large driver-friendly touch targets) */}
      <div className="shrink-0 bg-white dark:bg-[#0F1216] border-t border-black/10 dark:border-white/10 px-5 py-4 space-y-3">
        {/* Progress bar */}
        <div className="space-y-1.5">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Audio progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(audioDuration || 100)}
            aria-valuenow={Math.round(audioCurrentTime)}
            onClick={(e) => {
              if (!audioDuration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              onSeekAudio(Math.max(0, Math.min(1, ratio)));
            }}
            className="h-2 w-full bg-black/10 dark:bg-white/12 rounded-full overflow-hidden cursor-pointer"
          >
            <div
              className="h-full bg-[#E59536] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#6B7280] dark:text-[#8E96A3]">
            <span>{formatDuration(audioCurrentTime)}</span>
            <div className="flex items-end gap-[3px] h-3" aria-hidden="true">
              {[0, 140, 280, 90].map((delay, idx) => (
                <span
                  key={idx}
                  className={`w-[3px] h-full rounded-full transition-opacity ${
                    isPlaying
                      ? "bg-[#E59536] eq-bar opacity-100"
                      : "bg-[#8E96A3]/45 opacity-60 scale-y-[0.3]"
                  }`}
                  style={isPlaying ? { animationDelay: `${delay}ms` } : undefined}
                />
              ))}
            </div>
            <span>{audioDuration > 0 ? formatDuration(audioDuration) : "—:—"}</span>
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute audio" : "Mute audio"}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#4B5563] dark:text-[#B4BAC4] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onCyclePlaybackRate}
              aria-label={`Playback speed ${playbackRate}x`}
              className="min-w-[48px] min-h-[44px] px-2 rounded-xl font-mono-tabular text-xs font-medium text-[#4B5563] dark:text-[#B4BAC4] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              {playbackRate.toFixed(playbackRate % 1 === 0 ? 1 : 2)}x
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReplay}
              disabled={!currentEntry || isNarrating}
              aria-label="Replay current story"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#3F4752] dark:text-[#CBD0D8] hover:bg-black/6 dark:hover:bg-white/8 disabled:opacity-35 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={currentEntry ? onTogglePlay : onNextStory}
              disabled={isNarrating || isSynthesizing}
              aria-label={
                !currentEntry
                  ? "Narrate nearby surroundings"
                  : isPlaying
                    ? "Pause narration"
                    : "Play narration"
              }
              className="min-w-[56px] min-h-[56px] rounded-full bg-[#E59536] hover:bg-[#ECA248] text-[#111317] flex items-center justify-center shadow-sm disabled:opacity-60 transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#E59536] dark:focus-visible:ring-offset-[#0F1216]"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextStory}
              disabled={isNarrating}
              title="Narrate nearby"
              aria-label="Narrate next nearby landmark"
              className="min-h-[44px] px-3.5 rounded-full border border-black/12 dark:border-white/15 text-xs font-semibold text-[#14171C] dark:text-[#F2F4F7] hover:bg-black/5 dark:hover:bg-white/8 disabled:opacity-45 flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <span>{isNarrating ? "Finding..." : "Narrate Nearby"}</span>
              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
