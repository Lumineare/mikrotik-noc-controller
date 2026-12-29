import React, { useEffect } from 'react';
import {
  Activity,
  Layers,
  MapPin,
  Footprints,
  Bot,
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

export type ActiveView = 'fleet' | 'device' | 'map' | 'locator' | 'ai_chat';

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

  const navBtnClass = (isActive: boolean, isCompact: boolean) =>
    `w-full flex items-center gap-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
      isCompact ? 'justify-center p-2' : 'px-3 py-2'
    } ${
      isActive
        ? 'bg-[#d7dfef] text-[#11141c] font-bold'
        : 'text-[#475166] hover:bg-[#f2f4f8] hover:text-[#11141c]'
    }`;

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header */}
      <div
        className={`h-16 border-b border-[#ebeff5] flex items-center shrink-0 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNav('fleet')}
          className={`flex items-center gap-3 min-w-0 text-left cursor-pointer ${
            isCompact ? 'justify-center' : ''
          }`}
          title="Manajemen Wi-Fi RSAM"
        >
          <div className="w-9 h-9 rounded-2xl bg-[#d7dfef] text-[#11141c] flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" aria-hidden="true" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="font-extrabold text-sm tracking-tight text-[#11141c] flex items-center gap-1.5 leading-tight">
                <span>Wi-Fi RSAM</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#eef1f6] text-[#475166] font-mono font-bold">
                  v7
                </span>
              </div>
              <div className="text-[11px] text-[#646d7e] truncate">
                Manajemen AP
              </div>
            </div>
          )}
        </button>

        {!isCompact && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perkecil sidebar"
            title="Perkecil sidebar"
            className="hidden lg:inline-flex w-8 h-8 items-center justify-center rounded-full text-[#646d7e] hover:text-[#11141c] hover:bg-[#f2f4f8] transition-colors cursor-pointer shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-full text-[#646d7e] hover:text-[#11141c] hover:bg-[#f2f4f8] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {isCompact && (
        <div className="hidden lg:flex justify-center py-2.5 border-b border-[#ebeff5]">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perlebar sidebar"
            title="Perlebar sidebar"
            className="w-8 h-8 flex items-center justify-center rounded-full text-[#646d7e] hover:text-[#11141c] hover:bg-[#f2f4f8] transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Scrollable Navigation */}
      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {/* Group 1: Monitoring */}
        <div>
          {!isCompact && (
            <div className="px-3 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#8b95a7]">
              Pemantauan
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleNav('fleet')}
              title="Daftar AP"
              className={navBtnClass(activeView === 'fleet', isCompact)}
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && (
                <>
                  <span className="flex-1 text-left truncate">Daftar AP</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                      activeView === 'fleet'
                        ? 'bg-white/80 text-[#11141c] font-bold'
                        : 'bg-[#eef1f6] text-[#5a657a]'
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
              className={navBtnClass(activeView === 'map', isCompact)}
            >
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Denah &amp; Heatmap</span>}
            </button>

            <button
              type="button"
              onClick={() => handleNav('locator')}
              title="Pelacak Klien / Roaming"
              className={navBtnClass(activeView === 'locator', isCompact)}
            >
              <Footprints className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span className="flex-1 text-left truncate">Pelacak Klien</span>}
            </button>

            <button
              type="button"
              onClick={() => handleNav('ai_chat')}
              title="Asisten AI & Audit Semua AP"
              className={navBtnClass(activeView === 'ai_chat', isCompact)}
            >
              <Bot className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && (
                <>
                  <span className="flex-1 text-left truncate">Asisten AI</span>
                  <span
                    className={`text-[9.5px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                      activeView === 'ai_chat'
                        ? 'bg-white/80 text-[#6b5ce7]'
                        : 'bg-[#efebfd] text-[#6b5ce7]'
                    }`}
                  >
                    Audit
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('device')}
              title={activeDevice ? `Detail Router: ${activeDevice.name}` : 'Detail Router'}
              className={navBtnClass(activeView === 'device', isCompact)}
            >
              <Server className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!isCompact && (
                <div className="flex-1 min-w-0 text-left">
                  <div className="truncate leading-tight">Detail Router</div>
                  {activeDevice && (
                    <div className="text-[10px] font-mono text-[#646d7e] truncate mt-0.5">
                      {activeDevice.name}
                    </div>
                  )}
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Group 2: Kelola Massal */}
        <div>
          {!isCompact ? (
            <div className="px-3 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#8b95a7]">
              Kelola Massal
            </div>
          ) : (
            <div className="h-px bg-[#ebeff5] mx-2 my-1.5" />
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => handleAction(onOpenOptimizeModal)}
              title="Optimasi Channel AI untuk Semua AP"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Optimasi AI</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenWifiSyncModal)}
              title="Sinkronisasi SSID & Password Wi-Fi Massal"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Sinkronisasi Wi-Fi</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenMinRssiModal)}
              title="Atur Batas Sinyal Minimum (Roaming)"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#fdecef] text-[#d9385a] flex items-center justify-center shrink-0">
                <SignalLow className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Batas Sinyal</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenRfDistanceModal)}
              title="Estimasi Jarak & Daftar Tetangga Antar-AP"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#eef1f6] text-[#475166] flex items-center justify-center shrink-0">
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Jarak AP</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenBatchModal)}
              title="Jalankan Skrip RouterOS Massal"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Skrip Massal</span>}
            </button>
          </div>
        </div>

        {/* Group 3: Sistem */}
        <div>
          {!isCompact ? (
            <div className="px-3 mb-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#8b95a7]">
              Sistem
            </div>
          ) : (
            <div className="h-px bg-[#ebeff5] mx-2 my-1.5" />
          )}
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleAction(onOpenTelegramModal)}
              title="Konfigurasi Notifikasi Bot Telegram"
              className={`w-full flex items-center gap-2.5 rounded-2xl text-xs font-semibold text-[#333c4d] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer ${
                isCompact ? 'justify-center p-1.5' : 'px-2.5 py-1.5'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              {!isCompact && <span className="flex-1 text-left truncate">Notifikasi Telegram</span>}
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenAddModal)}
              title="Tambah Router MikroTik Baru"
              className={`my-pill-dark w-full flex items-center gap-2 text-xs cursor-pointer ${
                isCompact ? 'justify-center p-2' : 'justify-center px-3.5 py-2'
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
          className={`border-t border-[#ebeff5] p-3 shrink-0 ${
            isCompact ? 'flex flex-col items-center gap-2' : 'flex items-center justify-between gap-2'
          }`}
        >
          <div className={`flex items-center gap-2.5 min-w-0 ${isCompact ? 'justify-center' : ''}`}>
            <div
              className="w-8 h-8 rounded-full bg-[#eef1f6] flex items-center justify-center text-[#3b4459] shrink-0"
              title={`${user.name || user.username} (${user.role})`}
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#11141c] truncate leading-tight">
                  {user.name || user.username}
                </div>
                <div className="text-[10px] text-[#646d7e] font-mono truncate leading-tight">
                  {user.role}
                </div>
              </div>
            )}
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={() => handleAction(onLogout)}
              aria-label="Keluar dari aplikasi"
              title="Keluar"
              className="w-8 h-8 flex items-center justify-center text-[#646d7e] hover:text-[#d9385a] hover:bg-[#fdecef] rounded-full transition-colors cursor-pointer shrink-0"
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
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white border-r border-[#e3e7f0] transition-[width] duration-200 z-30 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex glass-backdrop"
          onClick={onCloseMobile}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[84vw] h-full bg-white border-r border-[#e3e7f0] shadow-2xl"
          >
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
};
