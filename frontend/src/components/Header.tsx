import React from 'react';
import {
  Search,
  RefreshCw,
  SlidersHorizontal,
  Menu,
  Activity,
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
  fleet: 'Semua Perangkat',
  map: 'Denah & Heatmap',
  locator: 'Pelacak Klien / Roaming',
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
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
      {/* Left: Mobile Sidebar Toggle + Contextual Page Title / Device Switcher */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Compact mobile brand */}
        <div className="lg:hidden flex items-center gap-1.5 shrink-0">
          <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <span className="font-bold text-xs font-mono text-slate-900">
            RSAM <span className="text-blue-600">NOC</span>
          </span>
        </div>

        <h1 className="hidden lg:block text-sm font-bold text-slate-900 tracking-tight truncate">
          {VIEW_TITLES[activeView]}
        </h1>

        {/* Device Selector Dropdown - only in Detail Router mode */}
        {activeView === 'device' && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden lg:inline text-slate-300">/</span>
            <select
              value={activeDeviceId}
              aria-label="Pilih perangkat router aktif"
              onChange={(e) => {
                onSelectDevice(e.target.value);
                if (activeView !== 'device') onChangeView('device');
              }}
              className="bg-slate-50 text-xs font-mono text-slate-800 border border-slate-300 rounded-md px-2.5 py-1.5 focus-visible:border-blue-600 max-w-[210px] sm:max-w-[340px] truncate"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id} className="bg-white text-slate-900">
                  {d.name} ({d.host}) {d.group ? `[${d.group}]` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Fleet Telemetry Strip, Quick Search, Polling & Refresh */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Fleet Status Strip */}
        <div className="hidden xl:flex items-center gap-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1">
          <span className="text-slate-500">Armada:</span>
          <span className="flex items-center gap-1.5 text-emerald-700 font-semibold tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
            {fleetSummary.online} Online
          </span>
          {fleetSummary.offline > 0 && (
            <span className="flex items-center gap-1.5 text-rose-700 font-semibold border-l border-slate-200 pl-2 tabular-nums">
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
              {fleetSummary.offline} Offline
            </span>
          )}
          <span className="text-slate-500 border-l border-slate-200 pl-2 tabular-nums">
            Avg CPU: <b className="text-slate-800 font-semibold">{fleetSummary.avg_cpu}%</b>
          </span>
        </div>

        {/* Search / Command Palette Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 rounded-md text-xs text-slate-700 transition-colors cursor-pointer"
          title="Buka Pencarian Router (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          <span className="hidden sm:inline font-medium">Cari...</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.2 text-[10px] font-mono bg-white text-slate-600 border border-slate-200 rounded">
            Ctrl+K
          </kbd>
        </button>

        {/* Polling Selector */}
        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs">
          <SlidersHorizontal className="w-3 h-3 text-slate-500 hidden sm:inline" aria-hidden="true" />
          <select
            value={pollingInterval}
            aria-label="Interval polling otomatis"
            onChange={(e) => onChangePolling(Number(e.target.value))}
            className="bg-transparent text-[11px] font-mono text-slate-700 font-medium"
          >
            <option value={1} className="bg-white text-slate-800">Poll: 1s</option>
            <option value={2} className="bg-white text-slate-800">Poll: 2s</option>
            <option value={5} className="bg-white text-slate-800">Poll: 5s</option>
            <option value={10} className="bg-white text-slate-800">Poll: 10s</option>
            <option value={0} className="bg-white text-slate-800">Pause</option>
          </select>
        </div>

        {/* Manual Refresh Button */}
        {onManualRefresh && (
          <button
            type="button"
            onClick={onManualRefresh}
            aria-label="Refresh data sekarang"
            className={`p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-md transition-colors cursor-pointer ${
              isRefreshing ? 'animate-spin text-blue-600' : ''
            }`}
            title="Refresh Data Sekarang"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
};
