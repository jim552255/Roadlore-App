import { useMemo, useState } from "react";
import { Bookmark, ExternalLink, Play, Search, Trash2 } from "lucide-react";
import { TOPIC_ARTWORK } from "../data/routes";
import type { Coords, DistanceUnit, TripLogEntry } from "../shared/types";
import { formatCoords, formatDistance, haversineMiles } from "../utils/geo";

interface TripLogViewProps {
  entries: TripLogEntry[];
  currentPosition: Coords;
  unit: DistanceUnit;
  onPlayEntry: (entry: TripLogEntry) => void;
  onToggleSave: (id: string) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onStartListening: () => void;
}

type LogFilter = "All" | "Saved" | "Buildings" | "Land & Nature" | "History";

const FILTERS: LogFilter[] = [
  "All",
  "Saved",
  "Buildings",
  "Land & Nature",
  "History",
];

export function TripLogView({
  entries,
  currentPosition,
  unit,
  onPlayEntry,
  onToggleSave,
  onDeleteEntry,
  onClearAll,
  onStartListening,
}: TripLogViewProps) {
  const [filter, setFilter] = useState<LogFilter>("All");
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter === "Saved" && !entry.saved) return false;
      if (
        filter !== "All" &&
        filter !== "Saved" &&
        entry.topic !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.regionName.toLowerCase().includes(q) ||
        entry.script.toLowerCase().includes(q)
      );
    });
  }, [entries, filter, query]);

  const savedCount = useMemo(
    () => entries.filter((e) => e.saved).length,
    [entries]
  );

  return (
    <main className="flex-1 overflow-y-auto subtle-scroll bg-[#F4F3EF] dark:bg-[#0E1013]">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
        {/* Heading & Summary */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-black/8 dark:border-white/8 pb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#14171C] dark:text-[#F2F4F7]">
              Trip Log
            </h1>
            <p className="text-sm text-[#5C6470] dark:text-[#98A0AD] mt-1 font-mono-tabular">
              {entries.length} {entries.length === 1 ? "story" : "stories"} heard ·{" "}
              {savedCount} saved
            </p>
          </div>

          {entries.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[40px] px-3.5 rounded-lg border border-black/10 dark:border-white/12 text-xs font-medium text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-white cursor-pointer"
                >
                  Clear Log
                </button>
              )}
            </div>
          )}
        </div>

        {/* Search & Filter Row */}
        {entries.length > 0 && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter trip log"
              className="flex items-center gap-1 p-1 bg-black/5 dark:bg-white/6 rounded-lg overflow-x-auto"
            >
              {FILTERS.map((f) => {
                const active = filter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`min-h-[36px] px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? "bg-white dark:bg-[#222731] text-[#14171C] dark:text-[#F2F4F7] shadow-xs"
                        : "text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-white"
                    }`}
                  >
                    {f}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-64">
              <Search
                className="w-4 h-4 text-[#6B7280] dark:text-[#8E96A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stops or regions"
                className="w-full min-h-[42px] pl-9 pr-3 rounded-lg bg-white dark:bg-[#16191F] border border-black/10 dark:border-white/10 text-sm text-[#14171C] dark:text-[#F2F4F7] placeholder:text-[#8E96A3] focus:outline-none focus:ring-2 focus:ring-[#E59536]"
              />
            </div>
          </div>
        )}

        {/* List / Empty State */}
        {entries.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#14171C] dark:text-[#F2F4F7]">
              No stops logged yet
            </h2>
            <p className="text-sm text-[#5C6470] dark:text-[#98A0AD] max-w-md mx-auto">
              Every building, landform, and historic stretch narrated on your drive
              will be saved here so you can replay or look it up once you park.
            </p>
            <button
              type="button"
              onClick={onStartListening}
              className="min-h-[44px] px-5 rounded-lg bg-[#E59536] hover:bg-[#ECA248] text-[#111317] text-sm font-semibold cursor-pointer transition-colors"
            >
              Return to Live Drive
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#5C6470] dark:text-[#98A0AD]">
            No stops match your current filter.
          </div>
        ) : (
          <div className="divide-y divide-black/8 dark:divide-white/8">
            {filtered.map((entry) => {
              const dist = haversineMiles(currentPosition, entry.coordinates);
              const art = TOPIC_ARTWORK[entry.topic] || TOPIC_ARTWORK.idle;
              return (
                <article
                  key={entry.id}
                  className="py-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start"
                >
                  <div className="w-full sm:w-36 h-36 sm:h-24 shrink-0 rounded-xl overflow-hidden bg-[#1A1F27]">
                    <img
                      src={art}
                      alt={entry.topic}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6470] dark:text-[#98A0AD]">
                      <span>{entry.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.regionName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {formatDistance(dist, unit)} away
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {new Date(entry.generatedAt).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-[#14171C] dark:text-[#F2F4F7]">
                      {entry.title}
                    </h2>

                    <p className="text-sm leading-relaxed text-[#3F4752] dark:text-[#C4CAD3] max-w-[70ch]">
                      {entry.script}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-mono-tabular text-[#6B7280] dark:text-[#8E96A3]">
                        {formatCoords(entry.coordinates)}
                      </span>
                      {entry.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#B86E16] dark:text-[#E59536] hover:underline font-medium"
                        >
                          <span>{src.name}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPlayEntry(entry)}
                      aria-label={`Play ${entry.title}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-[#E59536] hover:bg-[#ECA248] text-[#111317] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(entry.id)}
                      aria-label={entry.saved ? "Unsave stop" : "Save stop"}
                      className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/8 text-[#5C6470] dark:text-[#98A0AD] flex items-center justify-center cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${
                          entry.saved ? "fill-[#E59536] text-[#E59536]" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.title}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/8 text-[#6B7280] dark:text-[#8E96A3] hover:text-red-500 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
