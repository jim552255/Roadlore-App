import type { AppView } from "../shared/types";

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  isDriving: boolean;
  onToggleDrive: () => void;
  tripCount: number;
}

export function Header({
  activeView,
  onChangeView,
  isDriving,
  onToggleDrive,
  tripCount,
}: HeaderProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: "drive", label: "Live Drive" },
    { id: "log", label: tripCount > 0 ? `Trip Log (${tripCount})` : "Trip Log" },
    { id: "preferences", label: "Preferences" },
  ];

  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 bg-white/95 dark:bg-[#0E1013]/95 border-b border-black/8 dark:border-white/8 z-30">
      {/* Zone 1: Single text element wordmark */}
      <button
        type="button"
        onClick={() => onChangeView("drive")}
        className="font-display text-lg font-semibold tracking-tight text-[#14171C] dark:text-[#F2F4F7] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59536] rounded-md px-1 -ml-1 min-h-[44px] flex items-center"
      >
        Roadlore
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
      >
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              aria-current={active ? "page" : undefined}
              className={`relative min-h-[44px] flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E59536] rounded-sm ${
                active
                  ? "text-[#14171C] dark:text-[#F2F4F7]"
                  : "text-[#5C6470] dark:text-[#98A0AD] hover:text-[#14171C] dark:hover:text-[#F2F4F7]"
              }`}
            >
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E59536]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleDrive}
          className={`min-h-[40px] sm:min-h-[42px] px-4 sm:px-5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#E59536] dark:focus-visible:ring-offset-[#0E1013] ${
            isDriving
              ? "bg-[#1E232B] dark:bg-[#232830] text-[#F2F4F7] border border-black/15 dark:border-white/15 hover:bg-[#2B313B]"
              : "bg-[#E59536] text-[#111317] hover:bg-[#ECA248]"
          }`}
        >
          {isDriving ? "Pause Drive" : "Start Drive"}
        </button>
      </div>
    </header>
  );
}
