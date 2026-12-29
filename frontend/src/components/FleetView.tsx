import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Layers,
  Server,
  Terminal,
  CheckSquare,
  RefreshCw,
  AlertTriangle,
  Wifi,
  Cpu,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ArrowUpDown,
  Edit2,
  Trash2,
  Users,
  SignalLow,
  ChevronRight,
  Sparkles,
  Lock,
  ShieldCheck,
  Radio,
  Clock,
} from 'lucide-react';
import { FleetDevice, Device } from '../types';
import { DeviceCard } from './DeviceCard';
import { WifiDiagnostics } from './WifiDiagnostics';
import { DailyClientsChart } from './DailyClientsChart';

interface FleetViewProps {
  fleet: FleetDevice[];
  onSelectDevice: (id: string) => void;
  onEditDevice: (device: Device) => void;
  onDeleteDevice: (id: string, name: string) => void;
  onOpenBatchModal: (selectedIds?: string[]) => void;
  onOpenOptimizeModal: (selectedIds?: string[]) => void;
  onOpenWifiSyncModal: (selectedIds?: string[]) => void;
  onOpenMinRssiModal: (selectedIds?: string[]) => void;
  onRefreshFleet: () => void;
  isRefreshing?: boolean;
  onTestConnection: (device: Device | FleetDevice) => Promise<void>;
  testingDeviceId?: string | null;
}

export const FleetView: React.FC<FleetViewProps> = ({
  fleet,
  onSelectDevice,
  onEditDevice,
  onDeleteDevice,
  onOpenBatchModal,
  onOpenOptimizeModal,
  onOpenWifiSyncModal,
  onOpenMinRssiModal,
  onRefreshFleet,
  isRefreshing,
  onTestConnection,
  testingDeviceId,
}) => {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ONLINE' | 'WARNING' | 'ZERO_CLIENTS' | 'OFFLINE'>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<'grid' | 'table'>(() => {
    try {
      return localStorage.getItem('rsam_fleet_view_mode') === 'table' ? 'table' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [sortBy, setSortBy] = useState<'status' | 'clients_desc' | 'clients_asc' | 'cpu' | 'name' | 'ip'>('status');

  useEffect(() => {
    try {
      localStorage.setItem('rsam_fleet_view_mode', viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of fleet) {
      const g = d.group || 'Default';
      map.set(g, (map.get(g) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [fleet]);

  const filtered = useMemo(() => {
    const list = fleet.filter((d) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.host.toLowerCase().includes(q) ||
        (d.group && d.group.toLowerCase().includes(q)) ||
        (d.board && d.board.toLowerCase().includes(q));

      const matchGroup = selectedGroup === 'ALL' || (d.group || 'Default') === selectedGroup;

      let matchStatus = true;
      if (statusFilter === 'ONLINE') matchStatus = d.online;
      else if (statusFilter === 'OFFLINE') matchStatus = !d.online;
      else if (statusFilter === 'WARNING') matchStatus = d.online && (d.cpu_load || 0) >= 70;
      else if (statusFilter === 'ZERO_CLIENTS') matchStatus = d.online && d.clients_count === 0;

      return matchSearch && matchGroup && matchStatus;
    });

    const ipNum = (ip: string) =>
      ip.split('.').reduce((acc, oct) => acc * 256 + (parseInt(oct, 10) || 0), 0);

    return [...list].sort((a, b) => {
      if (sortBy === 'status') {
        const rank = (d: FleetDevice) => (!d.online ? 0 : (d.cpu_load || 0) >= 70 ? 1 : 2);
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
        if ((b.cpu_load || 0) !== (a.cpu_load || 0) && rank(a) === 1) {
          return (b.cpu_load || 0) - (a.cpu_load || 0);
        }
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'clients_desc') {
        if (a.online !== b.online) return a.online ? -1 : 1;
        const ca = a.clients_count ?? -1;
        const cb = b.clients_count ?? -1;
        if (cb !== ca) return cb - ca;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'clients_asc') {
        if (a.online !== b.online) return a.online ? -1 : 1;
        const ca = a.clients_count ?? Number.MAX_SAFE_INTEGER;
        const cb = b.clients_count ?? Number.MAX_SAFE_INTEGER;
        if (ca !== cb) return ca - cb;
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'cpu') {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return (b.cpu_load || 0) - (a.cpu_load || 0);
      }
      if (sortBy === 'ip') {
        return ipNum(a.host) - ipNum(b.host);
      }
      return a.name.localeCompare(b.name);
    });
  }, [fleet, search, selectedGroup, statusFilter, sortBy]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedIds(new Set(filtered.map((d) => d.id)));
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
  };

  const totalLiveClients = useMemo(
    () => fleet.reduce((sum, d) => sum + (d.online && typeof d.clients_count === 'number' ? d.clients_count : 0), 0),
    [fleet]
  );
  const zeroClientCount = useMemo(
    () => fleet.filter((d) => d.online && d.clients_count === 0).length,
    [fleet]
  );
  const onlineCount = useMemo(() => fleet.filter((d) => d.online).length, [fleet]);
  const offlineCount = useMemo(() => fleet.filter((d) => !d.online).length, [fleet]);
  const highCpuCount = useMemo(
    () => fleet.filter((d) => d.online && (d.cpu_load || 0) >= 70).length,
    [fleet]
  );
  const avgCpu = useMemo(() => {
    const on = fleet.filter((d) => d.online);
    if (!on.length) return 0;
    return Math.round((on.reduce((acc, d) => acc + (d.cpu_load || 0), 0) / on.length) * 10) / 10;
  }, [fleet]);

  const onlinePct = fleet.length > 0 ? Math.round((onlineCount / fleet.length) * 100) : 0;

  return (
    <div className="space-y-4 sm:space-y-5 pb-24">
      {/* Row 1: Material You Light Hero Tonal Card + Segmented Progress Capacity Card */}
      <section aria-label="Ringkasan status AP" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Signature Tonal Lavender-Slate Hero Card */}
        <div className="my-hero p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/75 flex items-center justify-center shrink-0">
                <Wifi className="w-5 h-5 text-[#11141c]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-[#11141c] tracking-tight truncate">
                  Wi-Fi RS Anwar Medika
                </div>
                <div className="text-xs font-semibold text-[#3b4459] truncate">
                  {onlineCount} online · {offlineCount} offline · Rata-rata CPU {avgCpu}%
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-sm font-extrabold font-mono text-[#2e3748] tabular-nums">
                {onlinePct}%
              </div>
              <div className="text-base font-extrabold text-[#11141c] tabular-nums leading-tight">
                {totalLiveClients} Klien
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenOptimizeModal(selectedIds.size > 0 ? Array.from(selectedIds) : undefined)}
            className="my-pill-cta w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#11141c]" aria-hidden="true" />
            <span>
              {selectedIds.size > 0
                ? `Optimalkan Terpilih · ${selectedIds.size} AP`
                : `Optimalkan Semua AP · ${fleet.length} AP`}
            </span>
          </button>
        </div>

        {/* Signature Segmented Progress Meter Card */}
        <div className="my-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-[#3b4459]" aria-hidden="true" />
              <span className="text-base font-extrabold text-[#11141c] tracking-tight">
                Status Koneksi AP
              </span>
            </div>
            <span className="text-lg font-extrabold font-mono text-[#11141c] tabular-nums">
              {onlinePct}%
            </span>
          </div>

          {/* Thick Segmented Pill Bar with Active Gap & End-Dot */}
          <div className="flex items-center gap-1.5 h-3" aria-label={`${onlinePct}% perangkat online`}>
            <div
              className="h-full rounded-full bg-[#2e3748] transition-all duration-500"
              style={{ width: `${Math.max(8, onlinePct)}%` }}
            />
            {onlinePct < 100 && (
              <div className="flex-1 h-full rounded-full bg-[#d7dfef] relative flex items-center justify-end pr-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2e3748]/65" aria-hidden="true" />
              </div>
            )}
          </div>

          {/* 3 Clean Metric Columns */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <div className="text-xs text-[#646d7e] font-medium">Online</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#11141c] tabular-nums mt-0.5">
                {onlineCount} <span className="text-xs font-semibold text-[#646d7e]">AP</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#646d7e] font-medium">Total Unit</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#11141c] tabular-nums mt-0.5">
                {fleet.length} <span className="text-xs font-semibold text-[#646d7e]">AP</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#646d7e] font-medium">Klien Live</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#11141c] tabular-nums mt-0.5">
                {totalLiveClients}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: 3-Column Bento Stat Tiles */}
      <section aria-label="Indikator kesehatan cepat" className="grid grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'OFFLINE' ? 'ALL' : 'OFFLINE')}
          className={`my-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-4 cursor-pointer ${
            statusFilter === 'OFFLINE' ? 'border-[#e79aad] bg-[#fff5f7]' : ''
          }`}
        >
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
              offlineCount > 0 ? 'bg-[#fdecef] text-[#d9385a]' : 'bg-[#eef1f6] text-[#3b4459]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div
              className={`text-xl sm:text-2xl font-extrabold tabular-nums leading-none ${
                offlineCount > 0 ? 'text-[#d9385a]' : 'text-[#11141c]'
              }`}
            >
              {offlineCount}
            </div>
            <div className="text-xs text-[#646d7e] font-medium mt-1.5 truncate">Offline / Error</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'WARNING' ? 'ALL' : 'WARNING')}
          className={`my-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-4 cursor-pointer ${
            statusFilter === 'WARNING' ? 'border-[#e6ba71] bg-[#fffbf0]' : ''
          }`}
        >
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
              highCpuCount > 0 ? 'bg-[#fef5e6] text-[#c97a12]' : 'bg-[#eef1f6] text-[#3b4459]'
            }`}
          >
            <Cpu className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div
              className={`text-xl sm:text-2xl font-extrabold tabular-nums leading-none ${
                highCpuCount > 0 ? 'text-[#c97a12]' : 'text-[#11141c]'
              }`}
            >
              {highCpuCount}
            </div>
            <div className="text-xs text-[#646d7e] font-medium mt-1.5 truncate">High CPU (&gt;70%)</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'ZERO_CLIENTS' ? 'ALL' : 'ZERO_CLIENTS')}
          className={`my-card-hover p-4 sm:p-5 text-left flex flex-col justify-between gap-4 cursor-pointer ${
            statusFilter === 'ZERO_CLIENTS' ? 'border-[#9ec5f8] bg-[#f4f9ff]' : ''
          }`}
        >
          <div className="w-10 h-10 rounded-2xl bg-[#eef1f6] text-[#3b4459] flex items-center justify-center">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-[#11141c] tabular-nums leading-none">
              {zeroClientCount}
            </div>
            <div className="text-xs text-[#646d7e] font-medium mt-1.5 truncate">0 Klien (Idle)</div>
          </div>
        </button>
      </section>

      {/* Row 2.5: Daily Connected Clients Line Chart */}
      <DailyClientsChart />

      {/* Row 3: Quick Action Feature List Cards */}
      <section aria-label="Menu cepat" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onOpenWifiSyncModal(selectedIds.size > 0 ? Array.from(selectedIds) : undefined)}
          className="my-card-hover p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
            <Wifi className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold text-[#11141c] truncate">Sinkronisasi Wi-Fi</div>
            <div className="text-xs text-[#646d7e] line-clamp-2 mt-0.5">
              Tambah, ganti nama/sandi, atau hapus SSID massal
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8b95a7] group-hover:text-[#11141c] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenMinRssiModal(selectedIds.size > 0 ? Array.from(selectedIds) : undefined)}
          className="my-card-hover p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#fdecef] text-[#d9385a] flex items-center justify-center shrink-0">
            <SignalLow className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold text-[#11141c] truncate">Batas Sinyal (Roaming)</div>
            <div className="text-xs text-[#646d7e] line-clamp-2 mt-0.5">
              Atur batas sinyal minimum agar klien lancar pindah AP
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8b95a7] group-hover:text-[#11141c] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenBatchModal(selectedIds.size > 0 ? Array.from(selectedIds) : undefined)}
          className="my-card-hover p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
            <Terminal className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold text-[#11141c] truncate">Skrip Massal</div>
            <div className="text-xs text-[#646d7e] line-clamp-2 mt-0.5">
              Jalankan perintah RouterOS serentak ke banyak AP
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8b95a7] group-hover:text-[#11141c] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onOpenOptimizeModal(selectedIds.size > 0 ? Array.from(selectedIds) : undefined)}
          className="my-card-hover p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold text-[#11141c] truncate">Optimasi AI</div>
            <div className="text-xs text-[#646d7e] line-clamp-2 mt-0.5">
              Atur channel, daya pancar &amp; analisis otomatis AI
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8b95a7] group-hover:text-[#11141c] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </section>

      {/* Quiet Trust / System Spec Row */}
      <div className="flex items-center justify-center flex-wrap gap-x-6 gap-y-2 py-1 text-[11px] text-[#646d7e] font-medium">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
          Jaringan Lokal RSAM
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
          Cek Otomatis 30 Detik
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-[#3b4459]" aria-hidden="true" />
          RouterOS API 8728
        </span>
      </div>

      {/* Wi-Fi Diagnostics Card */}
      <div className="rounded-[26px] overflow-hidden">
        <WifiDiagnostics fleet />
      </div>

      {/* Unified Fleet Directory Shell */}
      <section
        aria-label="Daftar perangkat AP"
        className="my-card overflow-hidden"
      >
        {/* Top Filter & Action Toolbar */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#ebeff5] flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Pill Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-[#8b95a7]" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Cari perangkat AP"
              placeholder="Cari nama AP, IP, ruangan, atau board..."
              className="w-full bg-[#f2f4f8] border border-[#e3e7f0] focus:border-[#4a5568] focus:bg-white rounded-full pl-10 pr-4 py-2 text-xs text-[#11141c] placeholder-[#8b95a7] focus:outline-none font-mono transition-colors"
            />
          </div>

          {/* Pill Status Tabs */}
          <div className="flex items-center gap-1 bg-[#f2f4f8] p-1 border border-[#e6eaf2] rounded-full text-xs font-mono overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-full transition-colors shrink-0 ${
                statusFilter === 'ALL'
                  ? 'bg-white text-[#11141c] font-bold shadow-xs'
                  : 'text-[#646d7e] hover:text-[#11141c]'
              }`}
            >
              Semua ({fleet.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ONLINE')}
              className={`px-3 py-1.5 rounded-full transition-colors shrink-0 ${
                statusFilter === 'ONLINE'
                  ? 'bg-[#e6f7f1] text-[#0b805f] font-bold'
                  : 'text-[#646d7e] hover:text-[#11141c]'
              }`}
            >
              Online ({onlineCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('WARNING')}
              className={`px-3 py-1.5 rounded-full transition-colors shrink-0 ${
                statusFilter === 'WARNING'
                  ? 'bg-[#fef5e6] text-[#c97a12] font-bold'
                  : 'text-[#646d7e] hover:text-[#11141c]'
              }`}
            >
              High CPU ({highCpuCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ZERO_CLIENTS')}
              className={`px-3 py-1.5 rounded-full transition-colors shrink-0 ${
                statusFilter === 'ZERO_CLIENTS'
                  ? 'bg-[#e8f2fe] text-[#2574db] font-bold'
                  : 'text-[#646d7e] hover:text-[#11141c]'
              }`}
              title="AP Online tetapi 0 klien Wi-Fi terhubung"
            >
              0 Klien ({zeroClientCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('OFFLINE')}
              className={`px-3 py-1.5 rounded-full transition-colors shrink-0 ${
                statusFilter === 'OFFLINE'
                  ? 'bg-[#fdecef] text-[#c22548] font-bold'
                  : 'text-[#646d7e] hover:text-[#11141c]'
              }`}
            >
              Offline ({offlineCount})
            </button>
          </div>

          {/* Directory Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onRefreshFleet}
              className={`flex items-center gap-1.5 px-3 py-1.5 bg-[#f2f4f8] hover:bg-[#e6eaf2] border border-[#e3e7f0] text-[#333c4d] rounded-full text-xs font-mono font-semibold transition-colors ${
                isRefreshing ? 'text-[#2574db]' : ''
              }`}
              title="Perbarui status perangkat"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Cek Ulang</span>
            </button>

            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#f2f4f8] hover:bg-[#e6eaf2] border border-[#e3e7f0] text-[#333c4d] rounded-full text-xs font-mono font-semibold transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#4a5568]" aria-hidden="true" />
              <span>Pilih ({filtered.length})</span>
            </button>

            {/* Sort selector */}
            <div className="flex items-center gap-1.5 bg-[#f2f4f8] border border-[#e3e7f0] rounded-full px-3 py-1.5 text-xs font-mono">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#646d7e] shrink-0" aria-hidden="true" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Urutkan daftar AP"
                className="bg-transparent text-xs text-[#333c4d] font-semibold focus:outline-none"
              >
                <option value="status">Bermasalah dulu</option>
                <option value="clients_desc">Klien terbanyak</option>
                <option value="clients_asc">Klien tersedikit (0 dulu)</option>
                <option value="cpu">CPU tertinggi</option>
                <option value="name">Nama A-Z</option>
                <option value="ip">IP Address</option>
              </select>
            </div>

            {/* Grid / List Card view switch */}
            <div className="flex items-center p-0.5 bg-[#f2f4f8] border border-[#e3e7f0] rounded-full">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Tampilan kartu grid"
                title="Tampilan Grid"
                className={`p-1.5 rounded-full transition-colors ${
                  viewMode === 'grid' ? 'bg-[#d7dfef] text-[#11141c]' : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Tampilan list kartu padat"
                title="Tampilan List"
                className={`p-1.5 rounded-full transition-colors ${
                  viewMode === 'table' ? 'bg-[#d7dfef] text-[#11141c]' : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Group / Location Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#f8f9fc] border-b border-[#ebeff5] flex items-center gap-1.5 overflow-x-auto text-xs font-mono">
          <span className="text-[#8b95a7] text-[10.5px] shrink-0 uppercase pr-1 font-bold flex items-center gap-1">
            <Layers className="w-3 h-3" aria-hidden="true" />
            Lokasi:
          </span>
          <button
            type="button"
            onClick={() => setSelectedGroup('ALL')}
            className={`px-3 py-1 rounded-full text-[11px] shrink-0 transition-colors ${
              selectedGroup === 'ALL'
                ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                : 'bg-white text-[#646d7e] border border-[#e3e7f0] hover:text-[#11141c]'
            }`}
          >
            Semua ({fleet.length})
          </button>
          {groups.map(([grp, count]) => (
            <button
              type="button"
              key={grp}
              onClick={() => setSelectedGroup(grp)}
              className={`px-3 py-1 rounded-full text-[11px] shrink-0 transition-colors ${
                selectedGroup === grp
                  ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                  : 'bg-white text-[#646d7e] border border-[#e3e7f0] hover:text-[#11141c]'
              }`}
            >
              {grp} ({count})
            </button>
          ))}
        </div>

        {/* Fleet Directory: Material You List Cards (matching reference list cards) OR Grid */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-[#646d7e] text-sm">
            Tidak ada router yang sesuai dengan kriteria filter.
          </div>
        ) : viewMode === 'table' ? (
          <div className="p-3.5 sm:p-4 bg-[#f2f4f8] space-y-2.5">
            {filtered.map((d) => {
              const isSel = selectedIds.has(d.id);
              const cpu = d.cpu_load ?? 0;
              const isHighCpu = d.online && cpu >= 70;
              const cpuBar = cpu >= 80 ? 'bg-[#d9385a]' : cpu >= 50 ? 'bg-[#c97a12]' : 'bg-[#2e3748]';
              const cpuTxt = cpu >= 80 ? 'text-[#d9385a]' : cpu >= 50 ? 'text-[#c97a12]' : 'text-[#11141c]';
              const hasGroup = Boolean(d.group && d.group.toLowerCase() !== 'default');
              const ver = d.version ? `v${d.version.replace(/\s*\(stable\)/i, '')}` : '';

              const iconBoxClass = !d.online
                ? 'bg-[#fdecef] text-[#d9385a]'
                : isHighCpu
                ? 'bg-[#fef5e6] text-[#c97a12]'
                : 'bg-[#e6f7f1] text-[#0e9f77]';

              return (
                <div
                  key={d.id}
                  onClick={() => onSelectDevice(d.id)}
                  className={`group rounded-[24px] px-4 py-3.5 flex items-center gap-3.5 transition-all cursor-pointer border shadow-xs ${
                    isSel
                      ? 'bg-[#edf2fa] border-[#7c8ea9] ring-1 ring-[#7c8ea9]/40'
                      : !d.online
                      ? 'bg-[#fff9fa] border-[#f3c6d0] hover:border-[#e79aad]'
                      : isHighCpu
                      ? 'bg-[#fffdf7] border-[#f3dbb1] hover:border-[#e6ba71]'
                      : 'bg-white border-[#e6eaf2] hover:border-[#c8d2e6] hover:shadow-md'
                  }`}
                >
                  {/* Checkbox */}
                  <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                    <input
                      type="checkbox"
                      checked={isSel}
                      onChange={() => handleToggleSelect(d.id)}
                      aria-label={`Pilih ${d.name}`}
                      className="w-4 h-4 rounded-md border-[#cbd2e1] accent-[#2e3748] cursor-pointer"
                    />
                  </div>

                  {/* Signature 44x44 Tonal Rounded-2xl Icon Box (matching reference list cards) */}
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBoxClass}`}>
                    {!d.online ? (
                      <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                    ) : isHighCpu ? (
                      <Cpu className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Wifi className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>

                  {/* Title + Subtitle Block */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDevice(d.id);
                        }}
                        className="text-sm font-extrabold text-[#11141c] group-hover:text-[#2574db] truncate text-left transition-colors"
                      >
                        {d.name}
                      </button>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          d.online ? 'bg-[#e6f7f1] text-[#0b805f]' : 'bg-[#fdecef] text-[#c22548]'
                        }`}
                      >
                        {d.online ? 'Online' : 'Offline'}
                      </span>

                      {hasGroup && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#eef1f6] text-[#475166]">
                          {d.group}
                        </span>
                      )}
                    </div>

                    <div className="text-xs font-mono text-[#646d7e] mt-0.5 flex items-center gap-1.5 flex-wrap truncate">
                      <span className="text-[#333c4d] font-medium">{d.host}</span>
                      {d.board && (
                        <>
                          <span className="text-[#cbd2e1]">·</span>
                          <span className="truncate">{d.board}</span>
                        </>
                      )}
                      {ver && (
                        <>
                          <span className="text-[#cbd2e1]">·</span>
                          <span>{ver}</span>
                        </>
                      )}
                      {d.online && d.uptime && (
                        <>
                          <span className="hidden sm:inline text-[#cbd2e1]">·</span>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#8b95a7]" aria-hidden="true" />
                            {d.uptime}
                          </span>
                        </>
                      )}
                      {!d.online && (
                        <>
                          <span className="text-[#cbd2e1]">·</span>
                          <span className="text-[#c22548] truncate">{d.error || 'Port 8728 tidak merespons'}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Telemetry Pills (Desktop/Tablet) */}
                  {d.online && (
                    <div className="hidden md:flex items-center gap-3 shrink-0 font-mono">
                      {/* Segmented Pill CPU Meter */}
                      <div className="w-28">
                        <div className="flex items-center justify-between text-[10px] mb-1">
                          <span className="text-[#646d7e] font-semibold">CPU</span>
                          <span className={`font-bold tabular-nums ${cpuTxt}`}>{cpu}%</span>
                        </div>
                        <div className="flex items-center gap-1 h-2">
                          <div
                            className={`h-full rounded-full ${cpuBar}`}
                            style={{ width: `${Math.min(100, Math.max(8, cpu))}%` }}
                          />
                          {cpu < 95 && <div className="flex-1 h-full rounded-full bg-[#e3e7f0]" />}
                        </div>
                      </div>

                      {/* Clients Pill */}
                      <div className="min-w-[64px] flex justify-end">
                        {d.clients_count === null || d.clients_count === undefined ? (
                          <span className="text-xs text-[#8b95a7]">-</span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                              d.clients_count === 0
                                ? 'bg-[#eef1f6] text-[#646d7e]'
                                : d.clients_count >= 35
                                ? 'bg-[#fdecef] text-[#c22548]'
                                : d.clients_count >= 25
                                ? 'bg-[#fef5e6] text-[#c97a12]'
                                : 'bg-[#e8f2fe] text-[#2574db]'
                            }`}
                          >
                            <Users className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{d.clients_count}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Quick Actions + Signature Chevron */}
                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onTestConnection(d)}
                      disabled={testingDeviceId === d.id}
                      aria-label={`Tes koneksi ${d.name}`}
                      title="Tes Koneksi"
                      className="w-8 h-8 flex items-center justify-center text-[#646d7e] hover:text-[#2574db] hover:bg-[#e8f2fe] rounded-full transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testingDeviceId === d.id ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditDevice(d as Device)}
                      aria-label={`Edit ${d.name}`}
                      title="Edit"
                      className="hidden sm:flex w-8 h-8 items-center justify-center text-[#646d7e] hover:text-[#c97a12] hover:bg-[#fef5e6] rounded-full transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDevice(d.id, d.name)}
                      aria-label={`Hapus ${d.name}`}
                      title="Hapus"
                      className="hidden sm:flex w-8 h-8 items-center justify-center text-[#646d7e] hover:text-[#d9385a] hover:bg-[#fdecef] rounded-full transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectDevice(d.id)}
                      aria-label={`Buka ${d.name}`}
                      className="w-7 h-7 flex items-center justify-center text-[#8b95a7] group-hover:text-[#11141c] group-hover:translate-x-0.5 transition-all"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-3.5 sm:p-4 bg-[#f2f4f8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.map((device) => (
              <DeviceCard
                key={device.id}
                device={device}
                isSelected={selectedIds.has(device.id)}
                onToggleSelect={handleToggleSelect}
                onOpenDashboard={onSelectDevice}
                onEdit={onEditDevice}
                onDelete={onDeleteDevice}
                onTestConnection={onTestConnection}
                isTesting={testingDeviceId === device.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* Floating Bulk Action Pill Bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 my-dock px-4 py-2.5 flex items-center gap-2.5 flex-wrap justify-center max-w-[95vw] animate-slide-up">
          <div className="flex items-center gap-2 text-xs font-mono text-[#11141c] px-1">
            <span className="w-2 h-2 rounded-full bg-[#2e3748]" />
            <span className="font-extrabold">{selectedIds.size}</span>
            <span className="text-[#646d7e] hidden sm:inline">AP dipilih</span>
          </div>

          <div className="h-5 w-px bg-[#dfe4ef]" />

          <button
            type="button"
            onClick={() => onOpenOptimizeModal(Array.from(selectedIds))}
            className="my-pill-dark flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>AI Optimize</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenWifiSyncModal(Array.from(selectedIds))}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#e6f7f1] hover:bg-[#d5f2e8] text-[#0b805f] font-bold rounded-full text-xs transition-colors cursor-pointer"
          >
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sync Wi-Fi</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenMinRssiModal(Array.from(selectedIds))}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#fdecef] hover:bg-[#fad8df] text-[#c22548] font-bold rounded-full text-xs transition-colors cursor-pointer"
          >
            <SignalLow className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Min-RSSI</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenBatchModal(Array.from(selectedIds))}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#e8f2fe] hover:bg-[#d6e8fd] text-[#2574db] font-bold rounded-full text-xs transition-colors cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Batch CLI</span>
          </button>

          <button
            type="button"
            onClick={handleClearSelection}
            className="px-2.5 py-1.5 text-xs text-[#646d7e] hover:text-[#11141c] font-semibold transition-colors cursor-pointer"
          >
            Batal
          </button>
        </div>
      )}
    </div>
  );
};
