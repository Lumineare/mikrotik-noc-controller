import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Device, FleetDevice, DashboardData, DeviceCreate, AuthUser } from './types';
import { api } from './api/client';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { FleetView } from './components/FleetView';
import { DeviceWorkspace } from './components/DeviceWorkspace';
import { CommandPalette } from './components/CommandPalette';
import { DeviceModal } from './components/DeviceModal';
import { BatchScriptModal } from './components/BatchScriptModal';
import { LoginPage } from './components/LoginPage';
import { ConfirmModal } from './components/ConfirmModal';
import { AlertModal } from './components/AlertModal';
import { ActionProgressModal, useActionProgress } from './components/ActionProgressModal';
import { FloorMapView } from './components/map/FloorMapView';
import { ClientLocatorView } from './components/locator/ClientLocatorView';
import { FleetAiAuditView } from './components/ai/FleetAiAuditView';
import { TelegramSettingsModal } from './components/TelegramSettingsModal';
import { OptimizeWizard } from './components/tabs/OptimizeWizard';
import { FleetWifiSyncModal } from './components/FleetWifiSyncModal';
import { FleetRfDistanceModal } from './components/FleetRfDistanceModal';
import { FleetMinRssiModal } from './components/FleetMinRssiModal';
import {
  Activity,
  RefreshCw,
  X,
  Home,
  MapPin,
  Footprints,
  Bot,
  Server,
  Wrench,
  Send,
} from 'lucide-react';

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);

  const [devices, setDevices] = useState<Device[]>([]);
  const [fleet, setFleet] = useState<FleetDevice[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>('');
  const [activeView, setActiveView] = useState<'fleet' | 'device' | 'map' | 'locator' | 'ai_chat'>('fleet');

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [pollingInterval, setPollingInterval] = useState<number>(2); // seconds, 0 = pause
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [testingDeviceId, setTestingDeviceId] = useState<string | null>(null);

  // Sidebar state
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rsam_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals state
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isTelegramModalOpen, setIsTelegramModalOpen] = useState(false);
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
  const [editDevice, setEditDevice] = useState<Device | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);
  const [isOptimizeModalOpen, setIsOptimizeModalOpen] = useState(false);
  const [isWifiSyncModalOpen, setIsWifiSyncModalOpen] = useState(false);
  const [isMinRssiModalOpen, setIsMinRssiModalOpen] = useState(false);
  const [isRfDistanceModalOpen, setIsRfDistanceModalOpen] = useState(false);
  const [featureSelectedIds, setFeatureSelectedIds] = useState<string[] | undefined>(undefined);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type?: 'danger' | 'warning' | 'info';
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message?: string;
    type?: 'success' | 'error' | 'info';
    details?: any;
  }>({
    isOpen: false,
    title: '',
  });
  const { progress: actionProgress, runAction, closeProgress } = useActionProgress();

  // Fleet summary stats
  const [fleetSummary, setFleetSummary] = useState({
    total: 0,
    online: 0,
    offline: 0,
    avg_cpu: 0,
  });

  // Load initial devices list
  const loadDevices = useCallback(async () => {
    try {
      const res = await api.getDevices();
      setDevices(res.devices || []);
      if (!activeDeviceId && res.devices?.length > 0) {
        const defaultDev = res.devices.find((d) => d.is_default) || res.devices[0];
        setActiveDeviceId(defaultDev.id);
      }
    } catch (err) {
      console.error('Failed to load devices list', err);
    }
  }, [activeDeviceId]);

  // Load fleet health
  const loadFleet = useCallback(async () => {
    try {
      const res = await api.getFleet();
      setFleet(res.devices);
      setFleetSummary(res.summary);
    } catch (err) {
      console.error('Failed to load fleet status', err);
    }
  }, []);

  // Load dashboard telemetry for active device
  const loadDashboard = useCallback(
    async (deviceId?: string) => {
      const targetId = deviceId || activeDeviceId;
      if (!targetId) return;
      try {
        const data = await api.getDashboard(targetId);
        setDashboardData(data);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      }
    },
    [activeDeviceId]
  );

  // Check auth session on startup
  useEffect(() => {
    const checkSession = async () => {
      const token = localStorage.getItem('rsam_noc_token');
      if (!token) {
        setIsCheckingAuth(false);
        return;
      }
      try {
        const cached = localStorage.getItem('rsam_noc_user');
        if (cached) {
          setAuthUser(JSON.parse(cached));
        }
        const res = await api.getMe();
        if (res.authenticated && res.user) {
          setAuthUser(res.user);
          localStorage.setItem('rsam_noc_user', JSON.stringify(res.user));
        } else {
          setAuthUser(null);
          localStorage.removeItem('rsam_noc_token');
          localStorage.removeItem('rsam_noc_user');
        }
      } catch {
        setAuthUser(null);
        localStorage.removeItem('rsam_noc_token');
        localStorage.removeItem('rsam_noc_user');
      } finally {
        setIsCheckingAuth(false);
      }
    };

    checkSession();

    const handleUnauthorized = () => {
      setAuthUser(null);
      localStorage.removeItem('rsam_noc_token');
      localStorage.removeItem('rsam_noc_user');
    };

    window.addEventListener('rsam-auth-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('rsam-auth-unauthorized', handleUnauthorized);
  }, []);

  // Initial load when user is logged in
  useEffect(() => {
    if (authUser) {
      loadDevices();
      loadFleet();
    }
  }, [authUser, loadDevices, loadFleet]);

  // Load dashboard when active device changes
  useEffect(() => {
    if (activeDeviceId) {
      loadDashboard(activeDeviceId);
    }
  }, [activeDeviceId, loadDashboard]);

  // Polling loop for active device dashboard
  useEffect(() => {
    if (pollingInterval <= 0 || !activeDeviceId || activeView !== 'device') return;
    const interval = setInterval(() => {
      loadDashboard(activeDeviceId);
    }, pollingInterval * 1000);
    return () => clearInterval(interval);
  }, [pollingInterval, activeDeviceId, activeView, loadDashboard]);

  // Polling loop for fleet overview (every 10s if on fleet view)
  useEffect(() => {
    if (activeView !== 'fleet' || pollingInterval <= 0) return;
    const interval = setInterval(() => {
      loadFleet();
    }, 10000);
    return () => clearInterval(interval);
  }, [activeView, pollingInterval, loadFleet]);

  // Global keyboard shortcuts (Ctrl+K, /)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      } else if (e.key === 'Escape') {
        setIsCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handlers
  const handleSelectDevice = (id: string) => {
    setActiveDeviceId(id);
    setActiveView('device');
    loadDashboard(id);
  };

  const handleOpenAddModal = () => {
    setEditDevice(null);
    setIsDeviceModalOpen(true);
  };

  const handleEditDevice = (device: Device) => {
    setEditDevice(device);
    setIsDeviceModalOpen(true);
  };

  const handleSaveDevice = async (data: DeviceCreate) => {
    const isEdit = Boolean(data.id);
    const label = data.name?.trim() || data.host;
    const res = await runAction(
      {
        loadingTitle: isEdit ? 'Memperbarui Router...' : 'Menambahkan Router...',
        loadingMessage: isEdit
          ? `Menyimpan perubahan "${label}" dan memperbarui daftar AP...`
          : `Mendaftarkan "${label}" (${data.host}) dan memeriksa status...`,
        successTitle: isEdit ? 'Router Diperbarui!' : 'Router Berhasil Ditambahkan!',
        errorTitle: isEdit ? 'Gagal Memperbarui Router' : 'Gagal Menambahkan Router',
      },
      async () => {
        if (data.id) {
          await api.updateDevice(data.id, data);
        } else {
          await api.createDevice(data);
        }
        await loadDevices();
        await loadFleet();
      }
    );
    if (!res.ok) {
      throw new Error(res.error || 'Gagal menyimpan perangkat');
    }
  };

  const handleDeleteDevice = (id: string, name: string) => {
    setConfirmModal({
      isOpen: true,
      title: `Hapus Router ${name}?`,
      message: `Perangkat dengan ID "${id}" akan dihapus dari daftar monitoring controller. Konfigurasi internal MikroTik di perangkat fisik tetap aman.`,
      type: 'danger',
      confirmText: 'Ya, Hapus Router',
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        await runAction(
          {
            loadingTitle: 'Menghapus Router...',
            loadingMessage: `Menghapus "${name}" (${id}) dari daftar dan memperbarui status...`,
            successTitle: 'Router Berhasil Dihapus!',
            errorTitle: 'Gagal Menghapus Router',
          },
          async () => {
            await api.deleteDevice(id);
            await loadDevices();
            await loadFleet();
            if (activeDeviceId === id) {
              const remaining = devices.filter((d) => d.id !== id);
              if (remaining.length > 0) {
                setActiveDeviceId(remaining[0].id);
              } else {
                setActiveDeviceId('');
                setActiveView('fleet');
              }
            }
          }
        );
      },
    });
  };

  const handleTestConnection = async (device: Device | FleetDevice) => {
    setTestingDeviceId(device.id);
    try {
      const res = await api.testDevice({
        host: device.host,
        port: device.port,
        user: device.user,
      });
      if (res.ok) {
        setAlertModal({
          isOpen: true,
          title: `Koneksi Socket Port 8728 Sukses!`,
          type: 'success',
          details: {
            identity: res.identity,
            board: res.board,
            version: res.version,
            uptime: res.uptime,
            cpu_load: res.cpu_load,
          },
        });
      } else {
        setAlertModal({
          isOpen: true,
          title: `Koneksi Gagal (${device.name})`,
          message: res.error || 'Tidak dapat menghubungi perangkat via port 8728.',
          type: 'error',
        });
      }
    } catch (err: any) {
      setAlertModal({
        isOpen: true,
        title: 'Error Koneksi Socket',
        message: err.message,
        type: 'error',
      });
    } finally {
      setTestingDeviceId(null);
    }
  };

  const handleOpenBatchModal = (selectedIds?: string[]) => {
    setBatchSelectedIds(selectedIds || devices.map((d) => d.id));
    setIsBatchModalOpen(true);
  };

  const handleOpenOptimizeModal = (selectedIds?: string[]) => {
    setFeatureSelectedIds(selectedIds && selectedIds.length > 0 ? selectedIds : undefined);
    setIsOptimizeModalOpen(true);
  };

  const handleOpenWifiSyncModal = (selectedIds?: string[]) => {
    setFeatureSelectedIds(selectedIds && selectedIds.length > 0 ? selectedIds : undefined);
    setIsWifiSyncModalOpen(true);
  };

  const handleOpenMinRssiModal = (selectedIds?: string[]) => {
    setFeatureSelectedIds(selectedIds && selectedIds.length > 0 ? selectedIds : undefined);
    setIsMinRssiModalOpen(true);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('rsam_sidebar_collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isOptimizeModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOptimizeModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOptimizeModalOpen]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (activeView === 'fleet') {
        await loadFleet();
      } else {
        await loadDashboard();
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const handleConfirmLogout = async () => {
    setIsLogoutModalOpen(false);
    await api.logout();
    setAuthUser(null);
    setActiveView('fleet');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#f2f4f8] flex flex-col items-center justify-center space-y-4 font-mono text-[#3b4459]">
        <div className="w-12 h-12 rounded-2xl bg-white border border-[#e3e7f0] flex items-center justify-center shadow-sm">
          <Activity className="w-6 h-6 animate-pulse text-[#3b4459]" />
        </div>
        <div className="text-xs text-[#646d7e] font-semibold tracking-wider uppercase">
          Memeriksa sesi login...
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginPage
        onLoginSuccess={(user) => {
          setAuthUser(user);
        }}
      />
    );
  }

  const activeFleet = fleet.length > 0 ? fleet : (devices as FleetDevice[]);

  return (
    <div className="min-h-screen bg-[#f2f4f8] text-[#11141c] flex font-sans selection:bg-[#cfd7e8] selection:text-[#11141c]">
      {/* Left Navigation & Feature Sidebar */}
      <Sidebar
        activeView={activeView}
        onChangeView={setActiveView}
        devices={devices}
        activeDeviceId={activeDeviceId}
        fleetSummary={fleetSummary}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenOptimizeModal={() => handleOpenOptimizeModal()}
        onOpenWifiSyncModal={() => handleOpenWifiSyncModal()}
        onOpenMinRssiModal={() => handleOpenMinRssiModal()}
        onOpenRfDistanceModal={() => setIsRfDistanceModalOpen(true)}
        onOpenBatchModal={() => handleOpenBatchModal()}
        onOpenTelegramModal={() => setIsTelegramModalOpen(true)}
        onOpenAddModal={handleOpenAddModal}
        user={authUser}
        onLogout={handleLogout}
      />

      {/* Right Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Slim Contextual Top Bar */}
        <Header
          devices={devices}
          activeDeviceId={activeDeviceId}
          onSelectDevice={handleSelectDevice}
          activeView={activeView}
          onChangeView={setActiveView}
          fleetSummary={fleetSummary}
          pollingInterval={pollingInterval}
          onChangePolling={setPollingInterval}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          isRefreshing={isRefreshing}
          onManualRefresh={handleManualRefresh}
        />

        {/* Main Workspace Body */}
        <main
          className={`flex-1 w-full mx-auto ${
            activeView === 'map'
              ? 'p-0 pb-24 lg:pb-0'
              : 'max-w-[1640px] px-4 py-4 sm:px-6 sm:py-5 pb-28 lg:pb-12'
          }`}
        >
          {activeView === 'fleet' ? (
            <FleetView
              fleet={activeFleet}
              onSelectDevice={handleSelectDevice}
              onEditDevice={handleEditDevice}
              onDeleteDevice={handleDeleteDevice}
              onOpenBatchModal={handleOpenBatchModal}
              onOpenOptimizeModal={handleOpenOptimizeModal}
              onOpenWifiSyncModal={handleOpenWifiSyncModal}
              onOpenMinRssiModal={handleOpenMinRssiModal}
              onRefreshFleet={loadFleet}
              isRefreshing={isRefreshing}
              onTestConnection={handleTestConnection}
              testingDeviceId={testingDeviceId}
            />
          ) : activeView === 'map' ? (
            <FloorMapView
              onSelectDevice={(id) => {
                handleSelectDevice(id);
              }}
            />
          ) : activeView === 'locator' ? (
            <ClientLocatorView
              onSelectFloorMap={(floorId, deviceId) => {
                setActiveView('map');
              }}
            />
          ) : activeView === 'ai_chat' ? (
            <FleetAiAuditView
              onSelectDevice={handleSelectDevice}
              onOpenWifiSyncModal={handleOpenWifiSyncModal}
            />
          ) : dashboardData ? (
            <DeviceWorkspace
              data={dashboardData}
              onBackToFleet={() => setActiveView('fleet')}
              onRefresh={() => loadDashboard()}
              isRefreshing={isRefreshing}
            />
          ) : (
            <div className="py-24 text-center space-y-3 font-mono">
              <RefreshCw className="w-8 h-8 mx-auto text-[#4a5568] animate-spin" />
              <div className="text-sm text-[#646d7e] font-medium">
                Menghubungkan socket RouterOS API port 8728 ke perangkat...
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Floating Bottom Pill Navigation Dock (Material You Light style on mobile/tablet) */}
      <nav
        aria-label="Navigasi cepat bawah"
        className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 my-dock px-2 py-1.5 flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => setActiveView('fleet')}
          aria-label="Daftar AP"
          title="Daftar AP"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeView === 'fleet'
              ? 'bg-[#cfd7e8] text-[#11141c]'
              : 'text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c]'
          }`}
        >
          <Home className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('map')}
          aria-label="Denah & Heatmap"
          title="Denah & Heatmap"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeView === 'map'
              ? 'bg-[#cfd7e8] text-[#11141c]'
              : 'text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c]'
          }`}
        >
          <MapPin className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('locator')}
          aria-label="Pelacak Klien"
          title="Pelacak Klien"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeView === 'locator'
              ? 'bg-[#cfd7e8] text-[#11141c]'
              : 'text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c]'
          }`}
        >
          <Footprints className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('ai_chat')}
          aria-label="Asisten AI"
          title="Asisten AI & Audit Semua AP"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeView === 'ai_chat'
              ? 'bg-[#cfd7e8] text-[#11141c]'
              : 'text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c]'
          }`}
        >
          <Bot className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('device')}
          aria-label="Detail Router"
          title="Detail Router"
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            activeView === 'device'
              ? 'bg-[#cfd7e8] text-[#11141c]'
              : 'text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c]'
          }`}
        >
          <Server className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => handleOpenOptimizeModal()}
          aria-label="Optimasi AI (Semua AP)"
          title="Optimasi AI"
          className="w-11 h-11 rounded-full flex items-center justify-center text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c] transition-all cursor-pointer"
        >
          <Wrench className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setIsTelegramModalOpen(true)}
          aria-label="Pengaturan Notifikasi Telegram"
          title="Notifikasi Telegram"
          className="w-11 h-11 rounded-full flex items-center justify-center text-[#5a657a] hover:bg-[#eef1f6] hover:text-[#11141c] transition-all cursor-pointer"
        >
          <Send className="w-5 h-5" aria-hidden="true" />
        </button>
      </nav>

      {/* Modals */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        devices={fleet.length > 0 ? fleet : devices}
        onSelectDevice={handleSelectDevice}
      />

      <DeviceModal
        isOpen={isDeviceModalOpen}
        onClose={() => setIsDeviceModalOpen(false)}
        onSave={handleSaveDevice}
        editDevice={editDevice}
      />

      <BatchScriptModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        devices={devices}
        initialSelectedIds={batchSelectedIds}
      />

      <TelegramSettingsModal
        isOpen={isTelegramModalOpen}
        onClose={() => setIsTelegramModalOpen(false)}
      />

      {/* AI Optimize Fleet Modal */}
      {isOptimizeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 glass-backdrop"
          onClick={() => setIsOptimizeModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[88vh] overflow-y-auto glass-modal rounded-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 glass-modal-header">
              <span className="text-sm font-extrabold text-[#11141c]">
                Optimasi Wi-Fi AI (Semua AP)
              </span>
              <button
                type="button"
                onClick={() => setIsOptimizeModalOpen(false)}
                aria-label="Tutup Optimasi AI"
                className="w-8 h-8 flex items-center justify-center rounded-full text-[#646d7e] hover:text-[#11141c] hover:bg-[#eef1f6] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <OptimizeWizard
                fleet
                fleetDevices={activeFleet}
                initialSelectedIds={featureSelectedIds}
                onApplied={loadFleet}
              />
            </div>
          </div>
        </div>
      )}

      {/* Fleet Wi-Fi Sync Modal */}
      <FleetWifiSyncModal
        isOpen={isWifiSyncModalOpen}
        onClose={() => setIsWifiSyncModalOpen(false)}
        fleet={activeFleet}
        initialSelectedIds={featureSelectedIds}
      />

      {/* Fleet RF Neighbor & Distance Modal */}
      <FleetRfDistanceModal
        isOpen={isRfDistanceModalOpen}
        onClose={() => setIsRfDistanceModalOpen(false)}
        fleet={activeFleet}
      />

      {/* Fleet Min-RSSI / Anti-Sticky Client Modal */}
      <FleetMinRssiModal
        isOpen={isMinRssiModalOpen}
        onClose={() => setIsMinRssiModalOpen(false)}
        initialSelectedIds={featureSelectedIds}
      />

      {/* Logout Confirmation Modal */}
      <ConfirmModal
        isOpen={isLogoutModalOpen}
        title="Keluar dari Dashboard?"
        message={`Sesi Anda akan diakhiri. Anda perlu login kembali untuk mengakses ${devices.length} perangkat AP RS Anwar Medika.`}
        confirmText="Ya, Keluar Sesi"
        cancelText="Batal"
        type="logout"
        userName={authUser?.name}
        userRole={authUser?.role}
        onConfirm={handleConfirmLogout}
        onCancel={() => setIsLogoutModalOpen(false)}
      />

      {/* Action Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        type={confirmModal.type}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Alert / Notification Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
        details={alertModal.details}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Non-closable Blocking Loading / Error Modal for Add & Delete */}
      <ActionProgressModal state={actionProgress} onClose={closeProgress} />
    </div>
  );
}
