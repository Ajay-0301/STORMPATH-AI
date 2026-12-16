import React from "react";
import { CloudLightning, LogOut, ShieldCheck, User } from "lucide-react";
import type { HealthStatus, NavSection } from "../../types/stormpath";

interface HeaderProps {
  health: HealthStatus | null;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  user?: { name: string; role: string } | null;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  health,
  activeSection,
  onSelectSection,
  user,
  onLogout,
}) => {
  const backendOk = health?.status === "ok";

  return (
    <header className="h-14 shrink-0 border-b-[1.5px] border-[#18120E] bg-[#FAF6EC] px-4 lg:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="lg:hidden flex items-center gap-2 font-display text-sm text-[#18120E]">
          <CloudLightning className="h-4 w-4 text-[#BA491B]" />
          STORMPATH <span className="text-[#BA491B]">AI</span>
        </div>

        {/* Mobile/tablet quick nav */}
        <div className="flex lg:hidden items-center gap-1">
          {(
            [
              ["command-center", "CMD"],
              ["weather-map", "MAP"],
              ["route-comparison", "CMP"],
            ] as [NavSection, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSection(id)}
              className={`px-2 py-1 font-mono text-[11px] font-bold border ${
                activeSection === id
                  ? "bg-[#BA491B] text-[#FAF6EC] border-[#18120E]"
                  : "bg-[#EBE3CF] text-[#18120E] border-[#18120E]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#BA491B]">
            DISPATCH //
          </span>
          <span className="font-editorial italic text-base text-[#18120E]">
            Weather-Aware Truck Routing &amp; Load Risk Intelligence
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border-[1.5px] border-[#18120E] ${
            backendOk
              ? "bg-[#1C5D3B] text-[#FAF6EC]"
              : "bg-[#EBE3CF] text-[#18120E]"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{backendOk ? "SYS ONLINE" : "CONNECTING"}</span>
        </div>

        <div className="flex items-center gap-2 pl-2.5 border-l-[1.5px] border-[#18120E]">
          <div className="h-7 w-7 bg-[#EBE3CF] border-[1.5px] border-[#18120E] flex items-center justify-center text-[#18120E]">
            <User className="h-3.5 w-3.5" />
          </div>
          <div className="hidden md:block leading-tight">
            <div className="text-xs font-bold text-[#18120E]">
              {user?.name || "Fleet Ops"}
            </div>
            <div className="font-mono text-[10px] text-[#574D3F] uppercase">
              {user?.role || "CONSOLE_01"}
            </div>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="ml-1 px-2 py-1 font-mono text-[10px] font-bold uppercase border-[1.5px] border-[#18120E] bg-[#EBE3CF] hover:bg-[#BA491B] hover:text-[#FAF6EC] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">EXIT</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
