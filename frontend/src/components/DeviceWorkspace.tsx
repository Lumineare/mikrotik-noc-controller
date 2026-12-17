import React, { useState } from 'react';
import {
  ArrowLeft,
  RefreshCw,
  Clock,
  Cpu,
  Database,
  HardDrive,
  Wifi,
  Layers,
  Network,
  Shield,
  Sliders,
  Activity,
  FileText,
  Server,
  Terminal,
  RotateCcw,
  Tag,
  AlertCircle,
  CheckCircle2,
  X,
  FileDown,
  Download,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react';
import { DashboardData, WirelessClient } from '../types';
import { Oscilloscope } from './Oscilloscope';
import { TabOverview } from './tabs/TabOverview';
import { TabWireless } from './tabs/TabWireless';
import { TabInterfaces } from './tabs/TabInterfaces';
import { TabNetworkArp } from './tabs/TabNetworkArp';
import { TabFirewall } from './tabs/TabFirewall';
import { TabServices } from './tabs/TabServices';
import { TabPing } from './tabs/TabPing';
import { TabLogs } from './tabs/TabLogs';
import { TabTerminal } from './tabs/TabTerminal';
import { TabAiOptimizer } from './tabs/TabAiOptimizer';
import { RfScanDrawer } from './map/RfScanDrawer';
import { api } from '../api/client';

interface DeviceWorkspaceProps {
  data: DashboardData;
  onBackToFleet: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

type TabKey =
  | 'overview'
  | 'ai'
  | 'wireless'
  | 'interfaces'
  | 'network'
  | 'firewall'
  | 'services'
  | 'ping'
  | 'logs'
  | 'terminal';

export const DeviceWorkspace: React.FC<DeviceWorkspaceProps> = ({
  data,
  onBackToFleet,
  onRefresh,
  isRefreshing,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  // Reboot modal state
  const [showRebootModal, setShowRebootModal] = useState(false);
  const [isRebooting, setIsRebooting] = useState(false);

  // Identity modal state
  const [showIdentModal, setShowIdentModal] = useState(false);
  const [newIdent, setNewIdent] = useState(data.system.identity || data.device_name || '');
  const [isSavingIdent, setIsSavingIdent] = useState(false);

  // Export & Backup modal state
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportConfig, setExportConfig] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [copiedExport, setCopiedExport] = useState(false);

  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupInfo, setBackupInfo] = useState<{ filename: string; message: string } | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);

  // RF Spectrum Scan state
  const [showRfScan, setShowRfScan] = useState(false);
  const [rfScanBand, setRfScanBand] = useState<'2g' | '5g'>('2g');

  // Feedback notification
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleExportConfig = async () => {
    setIsExporting(true);
    setShowExportModal(true);
    setExportConfig('');
    try {
      const res = await api.exportRouterConfig(data.device_id, true);
      setExportConfig(res.content || '');
    } catch (err: any) {
      showToast('err', `Gagal mengekspor konfigurasi: ${err.message}`);
      setShowExportModal(false);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    setShowBackupModal(true);
    setBackupInfo(null);
    try {
      const res = await api.createRouterBackup(data.device_id);
      setBackupInfo({ filename: res.filename, message: res.message });
      showToast('ok', `Backup sistem "${res.filename}" berhasil dibuat di MikroTik!`);
    } catch (err: any) {
      showToast('err', `Gagal membuat backup: ${err.message}`);
      setShowBackupModal(false);
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleCopyExport = () => {
    navigator.clipboard.writeText(exportConfig);
    setCopiedExport(true);
    setTimeout(() => setCopiedExport(false), 2000);
  };

  const handleDownloadExport = () => {
    const blob = new Blob([exportConfig], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.system.identity || data.device_name || 'mikrotik'}-export.rsc`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleReboot = async () => {
    setIsRebooting(true);
    try {
      await api.rebootRouter(data.device_id);
      showToast('ok', `Perintah reboot berhasil dikirim ke router ${data.device_name}. Router sedang memulai ulang.`);
      setShowRebootModal(false);
    } catch (err: any) {
      showToast('err', `Gagal reboot router: ${err.message}`);
    } finally {
      setIsRebooting(false);
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdent.trim()) return;
    setIsSavingIdent(true);
    try {
      await api.setRouterIdentity(data.device_id, newIdent.trim());
      showToast('ok', `Identity router berhasil diubah menjadi "${newIdent.trim()}"`);
      setShowIdentModal(false);
      onRefresh();
    } catch (err: any) {
      showToast('err', `Gagal mengubah identity: ${err.message}`);
    } finally {
      setIsSavingIdent(false);
    }
  };

  const { system, interfaces = [], network, firewall, logs = [], throughput } = data;

  const wirelessData = data.wireless as any;
  const wirelessClients: WirelessClient[] = Array.isArray(wirelessData)
    ? wirelessData
    : (wirelessData?.clients || []);
  const wirelessCount = wirelessData?.client_count ?? wirelessClients.length;

  const serviceItems = Array.isArray(data.services)
    ? data.services
    : ((data.services as any)?.services || []);
  const userItems = Array.isArray((data as any).users)
    ? (data as any).users
    : ((data.services as any)?.users || []);

  const arpItems = (network?.arp || []).map((a: any) => ({
    ...a,
    mac_address: a.mac_address || a.mac,
  }));

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'overview', label: 'Ringkasan', icon: <Server className="w-3.5 h-3.5" /> },
    { key: 'ai', label: 'AI Optimizer', icon: <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> },
    { key: 'wireless', label: 'Wireless (SSID & Klien)', icon: <Wifi className="w-3.5 h-3.5" />, badge: wirelessCount },
    { key: 'interfaces', label: 'Interfaces', icon: <Layers className="w-3.5 h-3.5" />, badge: interfaces.length },
    { key: 'terminal', label: 'Web Terminal', icon: <Terminal className="w-3.5 h-3.5" /> },
    { key: 'network', label: 'Network & ARP', icon: <Network className="w-3.5 h-3.5" />, badge: arpItems.length },
    { key: 'firewall', label: 'Firewall & NAT', icon: <Shield className="w-3.5 h-3.5" />, badge: (firewall?.filter?.length || 0) + (firewall?.nat?.length || 0) },
    { key: 'services', label: 'Service & Akun', icon: <Sliders className="w-3.5 h-3.5" />, badge: serviceItems.length + userItems.length },
    { key: 'ping', label: 'Diagnostik Ping', icon: <Activity className="w-3.5 h-3.5" /> },
    { key: 'logs', label: 'Router Logs', icon: <FileText className="w-3.5 h-3.5" />, badge: logs.length },
  ];

  return (
    <div className="space-y-4 pb-20 font-mono">
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs transition-all animate-fadeIn shadow-xs ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="flex-1 font-semibold">{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Router Tonal Hero Card (Material You Light) */}
      <div className="my-hero p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            onClick={onBackToFleet}
            className="w-10 h-10 bg-white/80 hover:bg-white text-[#11141c] rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-xs"
            title="Kembali ke Daftar Perangkat"
            aria-label="Kembali ke Daftar Perangkat"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-extrabold text-lg sm:text-xl text-[#11141c] font-sans tracking-tight truncate">
                {system.identity || data.device_name}
              </h2>
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                Online
              </span>
            </div>
            <div className="text-xs font-mono text-[#3b4459] flex items-center gap-2 flex-wrap mt-1">
              <span className="font-semibold">MikroTik {system.board || system.model || system.board_name || ''}</span>
              <span className="opacity-40">·</span>
              <span className="font-bold text-[#11141c]">ROS {system.version || system.routeros_version || 'v7'}</span>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Uptime {system.uptime || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Full-Pill Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('ai')}
            className={`my-pill-dark px-4 py-2 text-xs flex items-center gap-1.5 font-sans cursor-pointer ${
              activeTab === 'ai' ? 'ring-2 ring-[#11141c]/30' : ''
            }`}
            title="Buka AI Optimizer & Diagnostik Router"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Optimize</span>
          </button>

          <button
            onClick={handleExportConfig}
            className="my-pill-cta px-3.5 py-2 text-xs flex items-center gap-1.5 font-sans cursor-pointer"
            title="Export Konfigurasi Compact RouterOS (/export compact)"
          >
            <FileDown className="w-3.5 h-3.5 text-[#2574db]" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            onClick={handleCreateBackup}
            className="my-pill-cta px-3.5 py-2 text-xs flex items-center gap-1.5 font-sans cursor-pointer"
            title="Buat File Backup Binary RouterOS (/system backup save)"
          >
            <Database className="w-3.5 h-3.5 text-[#c97a12]" />
            <span className="hidden sm:inline">Backup</span>
          </button>

          <button
            onClick={() => {
              setNewIdent(system.identity || data.device_name || '');
              setShowIdentModal(true);
            }}
            className="my-pill-cta px-3.5 py-2 text-xs flex items-center gap-1.5 font-sans cursor-pointer"
            title="Ganti Identity Router"
          >
            <Tag className="w-3.5 h-3.5 text-[#475166]" />
            <span className="hidden sm:inline">Identity</span>
          </button>

          <button
            onClick={() => setShowRebootModal(true)}
            className="px-3.5 py-2 rounded-full bg-[#fdecef] hover:bg-[#fad8df] text-[#c22548] font-bold text-xs flex items-center gap-1.5 font-sans transition-colors cursor-pointer"
            title="Reboot Router"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reboot</span>
          </button>

          <button
            onClick={onRefresh}
            className={`w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#11141c] flex items-center justify-center transition-colors cursor-pointer ${
              isRefreshing ? 'animate-spin' : ''
            }`}
            title="Refresh Data Router"
            aria-label="Refresh Data Router"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 4 Material You KPI Bento Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 font-sans">
        {/* CPU */}
        <div className="my-card p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-2xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <span className={`text-lg font-extrabold font-mono tabular-nums ${system.cpu_load >= 80 ? 'text-[#d9385a]' : system.cpu_load >= 50 ? 'text-[#c97a12]' : 'text-[#11141c]'}`}>
              {system.cpu_load || 0}%
            </span>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#646d7e] mb-1.5">CPU Load</div>
            <div className="flex items-center gap-1 h-2">
              <div
                className={`h-full rounded-full ${system.cpu_load >= 80 ? 'bg-[#d9385a]' : system.cpu_load >= 50 ? 'bg-[#c97a12]' : 'bg-[#2e3748]'} transition-all duration-300`}
                style={{ width: `${Math.min(100, Math.max(8, system.cpu_load || 0))}%` }}
              />
              {(system.cpu_load || 0) < 95 && <div className="flex-1 h-full rounded-full bg-[#e3e7f0]" />}
            </div>
          </div>
        </div>

        {/* Free Memory */}
        <div className="my-card p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold font-mono text-[#11141c] tabular-nums leading-none">
              {system.memory_free_mb != null
                ? `${system.memory_free_mb} MB`
                : system.free_memory
                ? `${Math.round(system.free_memory / 1024 / 1024)} MB`
                : '0 MB'}
            </div>
            <div className="text-xs font-medium text-[#646d7e] mt-1.5">Free Memory</div>
          </div>
        </div>

        {/* Free Storage */}
        {(() => {
          const freeMb = system.disk_free_mb != null
            ? system.disk_free_mb
            : system.free_hdd
            ? Math.round(system.free_hdd / 1024 / 1024)
            : 0;
          const isLowStorage = freeMb < 2;
          return (
            <div className={`my-card p-4 sm:p-5 flex flex-col justify-between gap-3 ${isLowStorage ? 'border-[#e6ba71] bg-[#fffbf0]' : ''}`}>
              <div className="flex items-center justify-between">
                <div className={`w-10 h-10 rounded-2xl ${isLowStorage ? 'bg-[#fef5e6] text-[#c97a12]' : 'bg-[#efebfd] text-[#6b5ce7]'} flex items-center justify-center`}>
                  <HardDrive className="w-5 h-5" />
                </div>
                {isLowStorage && (
                  <span className="px-2 py-0.5 rounded-full bg-[#fef5e6] text-[#c97a12] text-[10px] font-bold font-mono">
                    MENIPIS
                  </span>
                )}
              </div>
              <div>
                <div className={`text-xl font-extrabold font-mono tabular-nums leading-none ${isLowStorage ? 'text-[#c97a12]' : 'text-[#11141c]'}`}>
                  {freeMb} MB
                </div>
                <div className="text-xs font-medium text-[#646d7e] mt-1.5">Free Storage</div>
              </div>
            </div>
          );
        })()}

        {/* Connected Clients */}
        <div className="my-card p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#fef5e6] text-[#c97a12] flex items-center justify-center">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold font-mono text-[#11141c] tabular-nums leading-none">
              {wirelessCount} <span className="text-xs font-semibold text-[#646d7e]">Klien</span>
            </div>
            <div className="text-xs font-medium text-[#646d7e] mt-1.5">Klien Wireless Aktif</div>
          </div>
        </div>
      </div>

      {/* Full-Pill Tab Rail */}
      <div className="bg-white border border-[#e6eaf2] rounded-full p-1.5 flex items-center gap-1 overflow-x-auto scrollbar-thin font-sans">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                  : 'text-[#646d7e] hover:text-[#11141c] hover:bg-[#f2f4f8]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                    isActive ? 'bg-white/85 text-[#11141c]' : 'bg-[#eef1f6] text-[#646d7e]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Real-time Oscilloscope Banner (Show on Overview tab) */}
      {activeTab === 'overview' && (
        <Oscilloscope
          rxBps={throughput?.rx_bps || 0}
          txBps={throughput?.tx_bps || 0}
          deviceName={system.identity}
        />
      )}

      {/* Tab Panels */}
      <div>
        {activeTab === 'overview' && <TabOverview system={system} deviceId={data.device_id} />}
        {activeTab === 'ai' && (
          <TabAiOptimizer
            deviceId={data.device_id}
            deviceName={system.identity || data.device_name}
            onRefreshParent={onRefresh}
          />
        )}
        {activeTab === 'wireless' && (
          <TabWireless
            deviceId={data.device_id}
            clients={wirelessClients}
            onRefresh={onRefresh}
            onOpenRfScan={(band) => {
              setRfScanBand(band || '2g');
              setShowRfScan(true);
            }}
          />
        )}
        {activeTab === 'interfaces' && (
          <TabInterfaces
            deviceId={data.device_id}
            interfaces={interfaces}
            onRefresh={onRefresh}
          />
        )}
        {activeTab === 'terminal' && (
          <TabTerminal
            deviceId={data.device_id}
            deviceName={system.identity || data.device_name}
          />
        )}
        {activeTab === 'network' && (
          <TabNetworkArp
            arp={arpItems}
            dnsCache={network?.dns_cache || []}
            routes={network?.routes || []}
            addresses={network?.addresses || []}
          />
        )}
        {activeTab === 'firewall' && (
          <TabFirewall filter={firewall?.filter || []} nat={firewall?.nat || []} />
        )}
        {activeTab === 'services' && (
          <TabServices services={serviceItems} users={userItems} />
        )}
        {activeTab === 'ping' && <TabPing deviceId={data.device_id} />}
        {activeTab === 'logs' && <TabLogs logs={logs} />}
      </div>

      {/* MODAL: REBOOT CONFIRMATION */}
      {showRebootModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center glass-backdrop p-4 font-mono text-xs">
          <div className="glass-modal rounded-2xl w-full max-w-md p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">Reboot Router MikroTik</h3>
                <p className="text-slate-500 text-[11px]">Konfirmasi tindakan reboot hardware</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-slate-700 space-y-2">
              <p>
                Apakah Anda yakin ingin me-restart router <b className="text-slate-900">{system.identity || data.device_name}</b>?
              </p>
              <p className="text-[11px] text-rose-700 font-semibold">
                Semua koneksi klien WiFi dan link jaringan pada router ini akan terputus sementara (sekitar 30-60 detik) selama proses booting.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowRebootModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors font-semibold cursor-pointer shadow-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleReboot}
                disabled={isRebooting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                {isRebooting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengirim Sinyal...</span>
                  </>
                ) : (
                  <span>Ya, Reboot Sekarang</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT IDENTITY */}
      {showIdentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center glass-backdrop p-4 font-mono text-xs">
          <div className="glass-modal rounded-2xl w-full max-w-md p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">Ubah Router Identity</h3>
                <p className="text-slate-500 text-[11px]">Nama perangkat di sistem MikroTik (/system identity)</p>
              </div>
            </div>

            <form onSubmit={handleSaveIdentity} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Nama Identity Baru
                </label>
                <input
                  type="text"
                  required
                  value={newIdent}
                  onChange={(e) => setNewIdent(e.target.value)}
                  placeholder="Contoh: APM-HRD / RSU-Melati-Lt2"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 font-mono shadow-xs"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIdentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors font-semibold cursor-pointer shadow-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingIdent}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSavingIdent ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Identity</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EXPORT CONFIGURATION */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center glass-backdrop p-4 font-mono text-xs">
          <div className="glass-modal rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                  <FileDown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">System Configuration Export (/export compact)</h3>
                  <p className="text-slate-500 text-[11px]">
                    Router: {data.system.identity || data.device_name}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isExporting ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
                <p>Mengekspor konfigurasi dari RouterOS socket API...</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-[11px] font-semibold">
                    Total {exportConfig.split('\n').length} baris script RouterOS (.rsc)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyExport}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition-colors font-semibold cursor-pointer shadow-xs"
                    >
                      {copiedExport ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Script</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={handleDownloadExport}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition-colors font-semibold cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .rsc</span>
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-auto bg-slate-50 border border-slate-300 rounded-xl p-3.5 text-[11px] font-mono text-slate-800 select-all max-h-[50vh] shadow-inner">
                  <pre className="whitespace-pre-wrap">{exportConfig}</pre>
                </div>
              </>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors font-semibold cursor-pointer shadow-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BACKUP SYSTEM */}
      {showBackupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center glass-backdrop p-4 font-mono text-xs">
          <div className="glass-modal rounded-2xl w-full max-w-md p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">System Backup (/system backup)</h3>
                  <p className="text-slate-500 text-[11px]">Membuat snapshot binary router</p>
                </div>
              </div>
              <button
                onClick={() => setShowBackupModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isBackingUp ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <RefreshCw className="w-8 h-8 text-amber-600 animate-spin" />
                <p>Membuat file binary backup di router...</p>
              </div>
            ) : backupInfo ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">File Backup Berhasil Dibuat!</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      File backup telah tersimpan di penyimpanan flash router MikroTik dan siap diunduh atau di-restore kapan saja.
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-[11px]">
                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium">Nama File:</span>
                    <span className="font-bold text-slate-900">{backupInfo.filename}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium">Status:</span>
                    <span className="text-blue-600 font-semibold">{backupInfo.message || 'Selesai'}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span className="font-medium">Lokasi Router:</span>
                    <span className="text-slate-700 font-mono">/file print</span>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowBackupModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors font-semibold cursor-pointer shadow-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RF Spectrum Scan Drawer */}
      <RfScanDrawer
        isOpen={showRfScan}
        onClose={() => setShowRfScan(false)}
        devices={[{
          id: data.device_id,
          name: system.identity || data.device_name,
          host: '',
          port: 8728,
          user: '',
          group: 'default',
          is_default: false,
        }]}
        defaultDeviceId={data.device_id}
        defaultBand={rfScanBand}
      />
    </div>
  );
};
