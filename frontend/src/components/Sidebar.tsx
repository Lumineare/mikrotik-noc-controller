import React, { useEffect } from 'react';
import {
  Activity,
  Layers,
  MapPin,
  Footprints,
  Server,
  SlidersHorizontal,
  Wifi,
  SignalLow,
  Ruler,
  Terminal,
  Send,
  Plus,
  LogOut,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { AuthUser, Device } from '../types';

export type ActiveView = 'fleet' | 'device' | 'map' | 'locator';

interface SidebarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  devices: Device[];
  activeDeviceId: string;
  fleetSummary: { total: number; online: number; offline: number; avg_cpu: number };
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenOptimizeModal: () => void;
  onOpenWifiSyncModal: () => void;
  onOpenMinRssiModal: () => void;
  onOpenRfDistanceModal: () => void;
  onOpenBatchModal: () => void;
  onOpenTelegramModal: () => void;
  onOpenAddModal: () => void;
  user?: AuthUser | null;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onChangeView,
  devices,
  activeDeviceId,
  fleetSummary,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenOptimizeModal,
  onOpenWifiSyncModal,
  onOpenMinRssiModal,
  onOpenRfDistanceModal,
  onOpenBatchModal,
  onOpenTelegramModal,
  onOpenAddModal,
  user,
  onLogout,
}) => {
  const activeDevice = devices.find((d) => d.id === activeDeviceId);
  const totalCount = fleetSummary.total || devices.length;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const handleNav = (view: ActiveView) => {
    onChangeView(view);
    onCloseMobile();
  };

  const handleAction = (fn: () => void) => {
    onCloseMobile();
    fn();
  };

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div
        className={`h-14 border-b border-slate-200 flex items-center shrink-0 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-3.5'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNav('fleet')}
          className={`flex items-center gap-2.5 min-w-0 text-left cursor-pointer ${
            isCompact ? 'justify-center' : ''
          }`}
          title="RSAM NOC Fleet Controller"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" aria-hidden="true" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="font-bold text-sm tracking-wide text-slate-900 flex items-center gap-1.5 font-mono leading-tight">
                <span>RSAM</span>
                <span className="text-blue-600">NOC</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                  v7
                </span>
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate">
                Fleet Controller
              </div>
            </div>
          )}
        </button>

        {/* Desktop collapse toggle */}
        {!isCompact && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perkecil sidebar"
            title="Perkecil sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Expand button when collapsed on desktop */}
      {isCompact && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perlebar sidebar"
            title="Perlebar sidebar"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Scrollable Menu Groups */}
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* Group 1: Monitoring Views */}
        <div>
          {!isCompact && (
            <div className="px-2.5 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Monitoring
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNav('fleet')}
              title="Semua Perangkat"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              } ${
                activeView === 'fleet'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                  : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Layers
                className={`w-4 h-4 shrink-0 ${activeView === 'fleet' ? 'text-blue-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {!isCompact && (
                <>
                  <span className="flex-1 text-left truncate">Semua Perangkat</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                      activeView === 'fleet'
                        ? 'bg-blue-100 text-blue-800 font-bold'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {totalCount}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('map')}
              title="Denah & Heatmap"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              } ${
                activeView === 'map'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                  : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
              }`}
            >
              <MapPin
                className={`w-4 h-4 shrink-0 ${activeView === 'map' ? 'text-blue-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {!isCompact && <span className="flex-1 text-left truncate">Denah &amp; Heatmap</span>}
            </button>

            <button
              type="button"
              onClick={() => handleNav('locator')}
              title="Pelacak Klien / Roaming"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              } ${
                activeView === 'locator'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                  : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Footprints
                className={`w-4 h-4 shrink-0 ${activeView === 'locator' ? 'text-blue-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {!isCompact && <span className="flex-1 text-left truncate">Pelacak Klien</span>}
            </button>

            <button
              type="button"
              onClick={() => handleNav('device')}
              title={activeDevice ? `Detail Router: ${activeDevice.name}` : 'Detail Router'}
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              } ${
                activeView === 'device'
                  ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                  : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
              }`}
            >
              <Server
                className={`w-4 h-4 shrink-0 ${activeView === 'device' ? 'text-blue-600' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              {!isCompact && (
                <div className="flex-1 min-w-0 text-left">
                  <div className="truncate leading-tight">Detail Router</div>
                  {activeDevice && (
                    <div className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
                      {activeDevice.name}
                    </div>
                  )}
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Group 2: Fleet Feature Tools */}
        <div>
          {!isCompact ? (
            <div className="px-2.5 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Fitur Armada
            </div>
          ) : (
            <div className="h-px bg-slate-200 mx-1 my-2" />
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleAction(onOpenOptimizeModal)}
              title="AI Optimize Armada (OmniRoute)"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-blue-50/80 hover:text-blue-800 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0 text-blue-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">AI Optimize</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenWifiSyncModal)}
              title="Sinkronisasi SSID & Ganti Password Wi-Fi Massal"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-emerald-50/80 hover:text-emerald-800 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <Wifi className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Wi-Fi Sync</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenMinRssiModal)}
              title="Min-RSSI Access-List (Anti-Sticky Client)"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-rose-50/80 hover:text-rose-800 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <SignalLow className="w-4 h-4 shrink-0 text-rose-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Min-RSSI</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenRfDistanceModal)}
              title="Estimasi Jarak & Daftar Tetangga RF Antar-AP"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <Ruler className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Jarak AP</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenBatchModal)}
              title="Jalankan Batch Script RouterOS Massal"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <Terminal className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Batch Script</span>}
            </button>
          </div>
        </div>

        {/* Group 3: Pengaturan & Tambah */}
        <div>
          {!isCompact ? (
            <div className="px-2.5 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Operasional
            </div>
          ) : (
            <div className="h-px bg-slate-200 mx-1 my-2" />
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleAction(onOpenTelegramModal)}
              title="Konfigurasi Notifikasi Bot Telegram"
              className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-sky-50/80 hover:text-sky-800 transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
              }`}
            >
              <Send className="w-4 h-4 shrink-0 text-sky-600" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Telegram Alert</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenAddModal)}
              title="Tambah Router MikroTik Baru"
              className={`w-full flex items-center gap-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white transition-colors cursor-pointer ${
                isCompact ? 'justify-center px-2 py-2.5' : 'px-3 py-2 mt-1.5'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span className="truncate">Tambah Router</span>}
            </button>
          </div>
        </div>
      </nav>

      {/* Footer: User Profile & Logout */}
      {user && (
        <div
          className={`border-t border-slate-200 p-2.5 shrink-0 ${
            isCompact ? 'flex flex-col items-center gap-1.5' : 'flex items-center justify-between gap-2'
          }`}
        >
          <div className={`flex items-center gap-2 min-w-0 ${isCompact ? 'justify-center' : ''}`}>
            <div
              className="w-7 h-7 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0"
              title={`${user.name || user.username} (${user.role})`}
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-800 truncate leading-tight">
                  {user.name || user.username}
                </div>
                <div className="text-[9.5px] text-blue-600 font-mono truncate leading-tight">
                  {user.role}
                </div>
              </div>
            )}
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={() => handleAction(onLogout)}
              aria-label="Logout dari Fleet Controller"
              title="Logout"
              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-md transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white border-r border-slate-200 transition-[width] duration-200 z-30 ${
          collapsed ? 'w-[64px]' : 'w-60'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex glass-backdrop"
          onClick={onCloseMobile}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigasi RSAM NOC"
            onClick={(e) => e.stopPropagation()}
            className="w-64 max-w-[82vw] h-full glass-modal border-r border-slate-200/80 shadow-xl"
          >
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
};
