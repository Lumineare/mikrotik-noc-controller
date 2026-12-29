import React from 'react';
import {
  Search,
  RefreshCw,
  SlidersHorizontal,
  Menu,
} from 'lucide-react';
import { Device } from '../types';
import { ActiveView } from './Sidebar';

interface HeaderProps {
  devices: Device[];
  activeDeviceId: string;
  onSelectDevice: (id: string) => void;
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  fleetSummary: { total: number; online: number; offline: number; avg_cpu: number };
  pollingInterval: number; // in seconds, 0 = paused
  onChangePolling: (sec: number) => void;
  onOpenCommandPalette: () => void;
  onOpenMobileSidebar: () => void;
  isRefreshing?: boolean;
  onManualRefresh?: () => void;
}

const VIEW_TITLES: Record<ActiveView, string> = {
  fleet: 'Daftar AP',
  map: 'Denah & Heatmap',
  locator: 'Pelacak Klien',
  ai_chat: 'Asisten AI',
  device: 'Detail Router',
};

export const Header: React.FC<HeaderProps> = ({
  devices,
  activeDeviceId,
  onSelectDevice,
  activeView,
  onChangeView,
  fleetSummary,
  pollingInterval,
  onChangePolling,
  onOpenCommandPalette,
  onOpenMobileSidebar,
  isRefreshing,
  onManualRefresh,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-[#f2f4f8]/92 backdrop-blur-md border-b border-[#e3e7f0] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      {/* Left: Mobile Menu + Chunky Bold Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Buka menu navigasi"
          className="lg:hidden w-9 h-9 rounded-full bg-white hover:bg-[#e8ecf4] text-[#333c4d] border border-[#dfe4ef] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>

        <h1 className="text-lg sm:text-xl font-extrabold text-[#11141c] tracking-tight truncate">
          {VIEW_TITLES[activeView]}
        </h1>

        {activeView === 'device' && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline text-[#c3cad9]">/</span>
            <select
              value={activeDeviceId}
              aria-label="Pilih perangkat router aktif"
              onChange={(e) => {
                onSelectDevice(e.target.value);
                if (activeView !== 'device') onChangeView('device');
              }}
              className="bg-white text-xs font-mono text-[#11141c] border border-[#dfe4ef] rounded-full px-3.5 py-1.5 focus-visible:border-[#4a5568] max-w-[180px] sm:max-w-[320px] truncate"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id} className="bg-white text-[#11141c]">
                  {d.name} ({d.host}) {d.group ? `[${d.group}]` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Clean Light Pills & Minimalist Refresh */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden xl:flex items-center gap-2.5 text-xs font-mono bg-white border border-[#e3e7f0] rounded-full px-3.5 py-1.5">
          <span className="flex items-center gap-1.5 text-[#0e9f77] font-bold tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#0e9f77]" aria-hidden="true" />
            {fleetSummary.online}/{fleetSummary.total} Online
          </span>
          {fleetSummary.offline > 0 && (
            <span className="flex items-center gap-1.5 text-[#d9385a] font-bold border-l border-[#e3e7f0] pl-2.5 tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[#d9385a]" aria-hidden="true" />
              {fleetSummary.offline} Off
            </span>
          )}
          <span className="text-[#646d7e] border-l border-[#e3e7f0] pl-2.5 tabular-nums">
            CPU <b className="text-[#11141c] font-bold">{fleetSummary.avg_cpu}%</b>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-[#e8ecf4] border border-[#e3e7f0] rounded-full text-xs text-[#333c4d] transition-colors cursor-pointer"
          title="Buka Pencarian Router (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-[#4a5568]" aria-hidden="true" />
          <span className="hidden sm:inline font-semibold">Cari</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-[#f2f4f8] text-[#646d7e] rounded-full">
            Ctrl+K
          </kbd>
        </button>

        <div className="hidden sm:flex items-center gap-1.5 bg-white border border-[#e3e7f0] rounded-full px-3 py-1.5 text-xs">
          <SlidersHorizontal className="w-3 h-3 text-[#646d7e]" aria-hidden="true" />
          <select
            value={pollingInterval}
            aria-label="Interval polling otomatis"
            onChange={(e) => onChangePolling(Number(e.target.value))}
            className="bg-transparent text-[11px] font-mono text-[#333c4d] font-semibold focus:outline-none"
          >
            <option value={1}>1s</option>
            <option value={2}>2s</option>
            <option value={5}>5s</option>
            <option value={10}>10s</option>
            <option value={0}>Pause</option>
          </select>
        </div>

        {onManualRefresh && (
          <button
            type="button"
            onClick={onManualRefresh}
            aria-label="Refresh data sekarang"
            className={`w-9 h-9 rounded-full flex items-center justify-center text-[#11141c] hover:bg-white border border-transparent hover:border-[#e3e7f0] transition-colors cursor-pointer ${
              isRefreshing ? 'animate-spin text-[#4a5568]' : ''
            }`}
            title="Refresh Data Sekarang"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
};
