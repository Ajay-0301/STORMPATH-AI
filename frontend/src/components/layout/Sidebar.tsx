import React from "react";
import {
  Activity,
  BarChart3,
  Compass,
  FileSpreadsheet,
  Map as MapIcon,
  ShieldAlert,
} from "lucide-react";
import type { NavSection } from "../../types/stormpath";

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  hasResults: boolean;
  userRole?: string;
}

const NAV_ITEMS: {
  id: NavSection;
  code: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "command-center",
    code: "01",
    label: "Command Center",
    subtitle: "Dispatch & Telemetry",
    icon: Compass,
  },
  {
    id: "route-intelligence",
    code: "02",
    label: "Route Intelligence",
    subtitle: "Timeline & Departure",
    icon: Activity,
  },
  {
    id: "weather-map",
    code: "03",
    label: "Weather Map",
    subtitle: "Corridor & Heatmap",
    icon: MapIcon,
  },
  {
    id: "route-comparison",
    code: "04",
    label: "Route Comparison",
    subtitle: "Side-by-Side Matrix",
    icon: BarChart3,
  },
  {
    id: "trip-analysis",
    code: "05",
    label: "Trip Analysis",
    subtitle: "Checkpoints & Load",
    icon: FileSpreadsheet,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  hasResults,
  userRole,
}) => {
  const isDriver = userRole === "Lead Driver";
  const visibleNavItems = isDriver
    ? NAV_ITEMS.filter(
        (item) =>
          item.id === "command-center" || item.id === "weather-map"
      ).map((item) =>
        item.id === "command-center"
          ? {
              ...item,
              label: "Cab Navigation",
              subtitle: "Speed & Hazard Feed",
            }
          : item
      )
    : NAV_ITEMS;

  return (
    <aside className="w-68 shrink-0 border-r-[1.5px] border-[#18120E] bg-[#EBE3CF] flex flex-col justify-between hidden lg:flex">
      <div>
        {/* Brand Masthead */}
        <div className="px-5 py-5 border-b-[1.5px] border-[#18120E] bg-[#FAF6EC]">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-[#BA491B] border-[1.5px] border-[#18120E] shadow-[2.5px_2.5px_0_#18120E] flex items-center justify-center text-[#FAF6EC]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base leading-none tracking-tight text-[#18120E]">
                STORMPATH <span className="text-[#BA491B]">AI</span>
              </div>
              <div className="font-editorial italic text-sm text-[#1C5D3B] mt-0.5">
                Freight Risk Manifesto
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-3.5 space-y-2">
          <div className="px-1 pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#574D3F]">
            {isDriver ? "Driver Mode" : "Dispatcher Ops"}
          </div>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-all cursor-pointer border-[1.5px] ${
                  active
                    ? "bg-[#FAF6EC] border-[#18120E] shadow-[3px_3px_0_#18120E] text-[#18120E]"
                    : "bg-[#E2D9C2]/60 border-transparent hover:border-[#18120E] hover:bg-[#FAF6EC]/70 text-[#3D352A]"
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold ${
                    active ? "text-[#BA491B]" : "text-[#6B6254]"
                  }`}
                >
                  {item.code}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold tracking-tight truncate">
                    {item.label}
                  </div>
                  <div className="font-editorial italic text-xs text-[#574D3F] truncate">
                    {item.subtitle}
                  </div>
                </div>
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#1C5D3B]" : "text-[#6B6254]"
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </div>

      {/* Risk Legend */}
      <div className="p-4 border-t-[1.5px] border-[#18120E] space-y-2.5 bg-[#E4DBC3]">
        <div className="brutal-card-light p-3">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[#18120E] mb-2">
            Severity Index
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium text-[#18120E]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 border border-[#18120E] bg-[#1C5D3B]" />{" "}
              Low
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 border border-[#18120E] bg-[#D97706]" />{" "}
              Moderate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 border border-[#18120E] bg-[#BA491B]" />{" "}
              High
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 border border-[#18120E] bg-[#DC2626]" />{" "}
              Severe
            </span>
            <span className="flex items-center gap-1.5 col-span-2">
              <span className="h-2.5 w-2.5 border border-[#18120E] bg-[#7F1D1D]" />{" "}
              No Travel (Restricted)
            </span>
          </div>
        </div>
        {!hasResults && (
          <div className="font-editorial italic text-xs text-[#574D3F] px-0.5">
            Configure origin, destination & load to run corridor analysis.
          </div>
        )}
      </div>
    </aside>
  );
};
