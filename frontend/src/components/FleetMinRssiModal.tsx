import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Search,
  AlertTriangle,
  CheckCircle2,
  WifiOff,
  Sliders,
  Trash2,
  Play,
  Eye,
  Footprints,
} from 'lucide-react';
import { api } from '../api/client';
import { ConfirmModal } from './ConfirmModal';
import { ActionProgressModal, useActionProgress } from './ActionProgressModal';

interface MinRssiDeviceRow {
  device_id: string;
  device_name: string;
  host: string;
  group: string;
  online: boolean;
  supported: boolean;
  suggested_edge: boolean;
  clients_count: number;
  weak_clients_count: number;
  worst_rssi_dbm: number | null;
  min_rssi: {
    active: boolean;
    partial: boolean;
    threshold_dbm: number | null;
    out_of_range: string | null;
    interface: string | null;
    total_acl_rules: number;
  };
  error: string | null;
}

interface ApplyResultPayload {
  ok: boolean;
  action: string;
  dry_run: boolean;
  threshold_dbm: number;
  out_of_range_sec: number;
  summary: {
    targeted: number;
    applied: number;
    skipped: number;
    failed: number;
    kicked_clients: number;
    would_kick_clients: number;
  };
  results: {
    device_id: string;
    device_name: string;
    host: string;
    ok: boolean;
    skipped?: boolean;
    dry_run?: boolean;
    kicked_clients: number;
    would_kick?: number;
    message: string;
  }[];
}

interface FleetMinRssiModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSelectedIds?: string[];
}

const PRESETS = [
  { dbm: -75, label: '-75 dBm', note: 'Ketat (indoor padat)' },
  { dbm: -78, label: '-78 dBm', note: 'Disarankan (RS)' },
  { dbm: -80, label: '-80 dBm', note: 'Moderat' },
  { dbm: -82, label: '-82 dBm', note: 'Longgar (pinggir)' },
];

export const FleetMinRssiModal: React.FC<FleetMinRssiModalProps> = ({
  isOpen,
  onClose,
  initialSelectedIds,
}) => {
  const [thresholdDbm, setThresholdDbm] = useState<number>(-75);
  const [outOfRangeSec, setOutOfRangeSec] = useState<number>(5);
  const [kickExisting, setKickExisting] = useState<boolean>(true);
  const [autoRoamEnabled, setAutoRoamEnabled] = useState<boolean>(false);
  const [autoRoamThr, setAutoRoamThr] = useState<number>(-75);
  const [autoRoamInterval, setAutoRoamInterval] = useState<number>(3);
  const [autoRoamMeta, setAutoRoamMeta] = useState<{
    last_run_at: string | null;
    kicked: number;
    planned: number;
  } | null>(null);
  const [savingAutoRoam, setSavingAutoRoam] = useState<boolean>(false);
  const [runningAutoRoam, setRunningAutoRoam] = useState<boolean>(false);
  const [autoRoamMsg, setAutoRoamMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MinRssiDeviceRow[]>([]);
  const [summary, setSummary] = useState<{
    total_aps: number;
    reachable_aps: number;
    configured_aps: number;
    unconfigured_aps: number;
    total_clients: number;
    total_weak_clients: number;
    edge_aps_count: number;
  } | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState<string>('');
  const [filterMode, setFilterMode] = useState<'all' | 'weak' | 'unconfigured' | 'active'>('all');
  const [applyResult, setApplyResult] = useState<ApplyResultPayload | null>(null);
  const [confirmState, setConfirmState] = useState<{
    action: 'apply' | 'remove';
    targetIds: string[];
    title: string;
    message: string;
    confirmText: string;
    type: 'info' | 'danger' | 'warning';
  } | null>(null);

  const { progress, runAction, closeProgress } = useActionProgress();

  const fetchData = async (thr = thresholdDbm, preserveSelection = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFleetMinRssi(thr);
      setDevices(res.devices || []);
      setSummary(res.summary || null);
      if (!preserveSelection) {
        if (initialSelectedIds && initialSelectedIds.length > 0) {
          setSelectedIds(new Set(initialSelectedIds));
        } else {
          // Default aman: pilih semua AP indoor online (kecualikan AP area parkir/luar)
          const indoorOnline = (res.devices || [])
            .filter((d) => d.online && d.supported && !d.suggested_edge)
            .map((d) => d.device_id);
          setSelectedIds(new Set(indoorOnline));
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat status Access-List Min-RSSI');
    } finally {
      setLoading(false);
    }
  };

  const loadAutoRoam = async () => {
    try {
      const res = await api.getFleetAutoRoam();
      if (res?.config) {
        setAutoRoamEnabled(Boolean(res.config.auto_roam_24h));
        setAutoRoamThr(Number(res.config.roam_thr_dbm ?? -75));
        setAutoRoamInterval(Number(res.config.roam_interval_min ?? 3));
      }
      if (res?.state) {
        setAutoRoamMeta({
          last_run_at: res.state.last_run_at,
          kicked: res.state.kicked || 0,
          planned: res.state.planned || 0,
        });
      }
    } catch {
      /* ignore */
    }
  };

  const handleToggleAutoRoam = async (next: boolean) => {
    setSavingAutoRoam(true);
    setAutoRoamMsg(null);
    try {
      await api.saveFleetAutoRoamConfig({
        auto_roam_24h: next,
        roam_thr_dbm: autoRoamThr,
        roam_interval_min: autoRoamInterval,
      });
      setAutoRoamEnabled(next);
      setAutoRoamMsg(
        next
          ? `Auto-Roam 24 Jam AKTIF (<= ${autoRoamThr} dBm setiap ${autoRoamInterval} menit, tanpa restart radio).`
          : 'Auto-Roam 24 Jam dimatikan.'
      );
    } catch (err: any) {
      setAutoRoamMsg(`Gagal menyimpan Auto-Roam: ${err?.message || 'Error'}`);
    } finally {
      setSavingAutoRoam(false);
    }
  };

  const handleRunAutoRoamNow = async () => {
    setRunningAutoRoam(true);
    setAutoRoamMsg(null);
    try {
      const res = await api.runFleetAutoRoam(false);
      setAutoRoamMsg(
        res.planned > 0
          ? `Auto-Roam selesai: ${res.kicked} klien sticky di-kick dari ${res.planned} kandidat agar pindah ke AP terdekat.`
          : 'Auto-Roam selesai: tidak ada klien sticky yang perlu dipindahkan saat ini.'
      );
      await loadAutoRoam();
      await fetchData(thresholdDbm, true);
    } catch (err: any) {
      setAutoRoamMsg(`Gagal menjalankan Auto-Roam: ${err?.message || 'Error'}`);
    } finally {
      setRunningAutoRoam(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setApplyResult(null);
      setAutoRoamMsg(null);
      fetchData(thresholdDbm, false);
      loadAutoRoam();
    }
  }, [isOpen]);

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices.filter((d) => {
      if (q && !d.device_name.toLowerCase().includes(q) && !d.host.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === 'weak') return d.weak_clients_count > 0;
      if (filterMode === 'unconfigured') return d.online && d.supported && !d.min_rssi.active;
      if (filterMode === 'active') return d.min_rssi.active;
      return true;
    });
  }, [devices, search, filterMode]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectIndoorOnly = () => {
    setSelectedIds(
      new Set(devices.filter((d) => d.online && d.supported && !d.suggested_edge).map((d) => d.device_id))
    );
  };

  const selectAllSupported = () => {
    setSelectedIds(new Set(devices.filter((d) => d.online && d.supported).map((d) => d.device_id)));
  };

  const selectWeakOnly = () => {
    setSelectedIds(
      new Set(
        devices
          .filter((d) => d.online && d.supported && d.weak_clients_count > 0)
          .map((d) => d.device_id)
      )
    );
  };

  const executeApply = async (
    action: 'apply' | 'remove',
    targetIds: string[],
    dryRun: boolean
  ) => {
    if (targetIds.length === 0) return;
    setApplyResult(null);
    const label =
      dryRun
        ? `Simulasi Min-RSSI (${targetIds.length} AP)...`
        : action === 'remove'
        ? `Mencabut rule Min-RSSI dari ${targetIds.length} AP...`
        : `Memasang Access-List Min-RSSI (${thresholdDbm} dBm) ke ${targetIds.length} AP...`;

    const res = await runAction(
      {
        loadingTitle: dryRun ? 'Simulasi Min-RSSI' : action === 'remove' ? 'Cabut Min-RSSI' : 'Pasang Min-RSSI',
        loadingMessage: label,
        successTitle: dryRun
          ? 'Simulasi selesai'
          : action === 'remove'
          ? 'Rule Min-RSSI dicabut'
          : 'Rule Min-RSSI terpasang',
      },
      async () => {
        return api.applyFleetMinRssi({
          action,
          threshold_dbm: thresholdDbm,
          out_of_range_sec: outOfRangeSec,
          interface: 'all',
          device_ids: targetIds,
          kick_existing: kickExisting,
          dry_run: dryRun,
        });
      }
    );

    if (res.ok && res.data) {
      setApplyResult(res.data);
      if (!dryRun) {
        await fetchData(thresholdDbm, true);
      }
    }
  };

  const requestApplyConfirm = (action: 'apply' | 'remove', targetIds: string[], singleName?: string) => {
    if (targetIds.length === 0) return;
    if (action === 'remove') {
      setConfirmState({
        action: 'remove',
        targetIds,
        title: singleName ? `Cabut Min-RSSI di ${singleName}?` : `Cabut Min-RSSI di ${targetIds.length} AP?`,
        message:
          'Rule Access-List NOC-min-rssi-allow dan NOC-min-rssi-reject akan dihapus dari AP target. Rule ACL kustom lain tidak disentuh.',
        confirmText: 'Cabut Rule',
        type: 'danger',
      });
    } else {
      setConfirmState({
        action: 'apply',
        targetIds,
        title: singleName
          ? `Pasang Min-RSSI (${thresholdDbm} dBm) di ${singleName}?`
          : `Pasang Min-RSSI (${thresholdDbm} dBm) ke ${targetIds.length} AP?`,
        message:
          `MikroTik akan memasang 2 rule Access-List di interface=all (izinkan ${thresholdDbm}..120 dBm dengan toleransi ${outOfRangeSec} detik, tolak -120..${thresholdDbm - 1} dBm).` +
          (kickExisting
            ? ` Klien yang saat ini nyangkut di bawah ${thresholdDbm} dBm akan langsung di-kick agar pindah ke AP terdekat.`
            : ''),
        confirmText: singleName ? 'Pasang ke AP Ini' : `Pasang ke ${targetIds.length} AP`,
        type: 'warning',
      });
    }
  };

  if (!isOpen) return null;

  const selectedArray = Array.from(selectedIds);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 glass-backdrop">
      <div className="glass-modal rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="glass-modal-header px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Min-RSSI / Anti-Sticky Client (Access-List MikroTik)
              </h2>
              <p className="text-[11px] text-slate-600 truncate">
                Putus otomatis klien sinyal lemah di semua SSID (wlan1-wlan4) langsung di hardware AP, real-time 24/7.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchData(thresholdDbm, true)}
              disabled={loading}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-700 bg-white/80 hover:bg-white border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
              <span>Scan Ulang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white/70 rounded-lg transition-colors cursor-pointer"
              aria-label="Tutup modal Min-RSSI"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/70 bg-white/55 border-b border-slate-200/70 text-xs">
            <div className="px-4 py-2.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">AP Terpasang</div>
              <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                <span className={summary.configured_aps > 0 ? 'text-emerald-700' : 'text-slate-800'}>
                  {summary.configured_aps}
                </span>
                <span className="text-xs font-normal text-slate-500"> / {summary.reachable_aps} online</span>
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Nyangkut (&lt; {thresholdDbm} dBm)
              </div>
              <div className="text-base font-bold font-mono mt-0.5">
                <span className={summary.total_weak_clients > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  {summary.total_weak_clients} klien
                </span>
              </div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Total Klien Aktif</div>
              <div className="text-base font-bold font-mono text-slate-900 mt-0.5">{summary.total_clients}</div>
            </div>
            <div className="px-4 py-2.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">AP Area Pinggir</div>
              <div className="text-base font-bold font-mono text-amber-700 mt-0.5">
                {summary.edge_aps_count} AP
                <span className="text-[10px] font-sans font-normal text-slate-500 ml-1">(auto-kecuali)</span>
              </div>
            </div>
          </div>
        )}

        {/* Auto-Roam 24h Banner */}
        <div className="px-5 py-2.5 bg-blue-50/60 border-b border-blue-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Footprints className="w-4 h-4 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-900">Auto-Roam 24 Jam ke AP Terdekat</span>
                <span
                  className={`px-1.5 py-0.2 rounded font-mono text-[10px] font-bold ${
                    autoRoamEnabled
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {autoRoamEnabled ? `AKTIF · <= ${autoRoamThr} dBm / ${autoRoamInterval}m` : 'NONAKTIF'}
                </span>
                {autoRoamMeta?.last_run_at && (
                  <span className="text-[10px] font-mono text-slate-500">
                    Terakhir: {autoRoamMeta.last_run_at} ({autoRoamMeta.kicked} kick)
                  </span>
                )}
              </div>
              {autoRoamMsg && (
                <div className="text-[11px] font-mono text-blue-800 mt-0.5">{autoRoamMsg}</div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningAutoRoam}
              onClick={handleRunAutoRoamNow}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-mono font-semibold cursor-pointer disabled:opacity-50"
            >
              {runningAutoRoam ? 'Menjalankan...' : 'Kick Roam Sekarang'}
            </button>
            <button
              type="button"
              disabled={savingAutoRoam}
              onClick={() => handleToggleAutoRoam(!autoRoamEnabled)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                autoRoamEnabled
                  ? 'bg-slate-800 hover:bg-slate-900 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {autoRoamEnabled ? 'Matikan' : 'Aktifkan 24 Jam'}
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="px-5 py-3.5 bg-white/45 border-b border-slate-200/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono font-semibold text-slate-700 mr-1">Batas Min-RSSI:</span>
              {PRESETS.map((p) => (
                <button
                  key={p.dbm}
                  type="button"
                  onClick={() => {
                    setThresholdDbm(p.dbm);
                    fetchData(p.dbm, true);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                    thresholdDbm === p.dbm
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white/80 text-slate-700 border-slate-200/80 hover:bg-white'
                  }`}
                  title={p.note}
                >
                  {p.label}
                </button>
              ))}
              <input
                type="number"
                min={-90}
                max={-60}
                value={thresholdDbm}
                onChange={(e) => setThresholdDbm(Math.max(-90, Math.min(-60, Number(e.target.value) || -78)))}
                className="w-16 px-2 py-1 text-xs font-mono bg-white/90 border border-slate-200 rounded-lg text-slate-900 text-center"
                title="Batas custom (-90 sampai -60 dBm)"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-slate-700 font-mono">
                <span className="text-[11px] text-slate-600">Toleransi:</span>
                <select
                  value={outOfRangeSec}
                  onChange={(e) => setOutOfRangeSec(Number(e.target.value))}
                  className="px-2 py-1 text-xs font-mono bg-white/90 border border-slate-200 rounded-lg text-slate-800"
                >
                  <option value={5}>5 detik</option>
                  <option value={10}>10 detik (default)</option>
                  <option value={15}>15 detik</option>
                  <option value={20}>20 detik</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={kickExisting}
                  onChange={(e) => setKickExisting(e.target.checked)}
                  className="rounded accent-rose-600"
                />
                <span>Langsung kick klien lemah sekarang</span>
              </label>
            </div>
          </div>

          {/* Selection & Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={selectIndoorOnly}
                className="px-2 py-1 rounded-md bg-white/85 hover:bg-white border border-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Pilih Indoor Saja
              </button>
              <button
                type="button"
                onClick={selectWeakOnly}
                className="px-2 py-1 rounded-md bg-white/85 hover:bg-white border border-slate-200 text-rose-700 font-medium cursor-pointer"
              >
                Hanya AP Klien Lemah
              </button>
              <button
                type="button"
                onClick={selectAllSupported}
                className="px-2 py-1 rounded-md bg-white/85 hover:bg-white border border-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                Semua AP
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2 py-1 rounded-md bg-white/85 hover:bg-white border border-slate-200 text-slate-500 font-medium cursor-pointer"
              >
                Kosongkan
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex rounded-lg bg-slate-100/90 p-0.5 text-[11px] font-mono">
                {(['all', 'weak', 'unconfigured', 'active'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilterMode(m)}
                    className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                      filterMode === m ? 'bg-white text-slate-900 font-bold shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {m === 'all' ? 'Semua' : m === 'weak' ? 'Ada Lemah' : m === 'unconfigured' ? 'Belum Pasang' : 'Aktif'}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari AP / IP..."
                  className="pl-8 pr-2.5 py-1 text-xs bg-white/90 border border-slate-200 rounded-lg text-slate-800 w-44 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {applyResult && (
            <div className="p-3 rounded-xl bg-white/85 border border-slate-200/90 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  {applyResult.dry_run ? (
                    <Eye className="w-4 h-4 text-blue-600" />
                  ) : applyResult.summary.failed === 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    {applyResult.dry_run
                      ? `Hasil Simulasi (${applyResult.summary.targeted} AP)`
                      : `Hasil ${applyResult.action === 'remove' ? 'Cabut' : 'Pasang'} Min-RSSI`}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-emerald-700 font-bold">OK: {applyResult.summary.applied}</span>
                  {applyResult.summary.skipped > 0 && (
                    <span className="text-slate-500">Skip: {applyResult.summary.skipped}</span>
                  )}
                  {applyResult.summary.failed > 0 && (
                    <span className="text-rose-600 font-bold">Gagal: {applyResult.summary.failed}</span>
                  )}
                  {applyResult.dry_run ? (
                    <span className="text-blue-700 font-bold">
                      Akan kick: {applyResult.summary.would_kick_clients} klien
                    </span>
                  ) : (
                    applyResult.summary.kicked_clients > 0 && (
                      <span className="text-rose-700 font-bold">
                        Di-kick: {applyResult.summary.kicked_clients} klien
                      </span>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setApplyResult(null)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-[11px] font-mono">
                {applyResult.results.map((r) => (
                  <div key={r.device_id} className="py-1 flex items-center justify-between gap-2">
                    <span className="text-slate-800 truncate">{r.device_name}</span>
                    <span className={r.ok ? 'text-emerald-700' : 'text-rose-600'}>{r.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loading && devices.length === 0 ? (
            <div className="py-14 text-center text-xs font-mono text-slate-500 flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
              <span>Memindai Access-List & klien lemah di seluruh AP...</span>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-white/80 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[10px] font-mono uppercase text-slate-500">
                    <th className="py-2 px-3 w-8"></th>
                    <th className="py-2 px-3">Perangkat AP</th>
                    <th className="py-2 px-3">Status Rule Min-RSSI</th>
                    <th className="py-2 px-3">Klien Lemah (&lt; {thresholdDbm} dBm)</th>
                    <th className="py-2 px-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {filteredDevices.map((d) => {
                    const checked = selectedIds.has(d.device_id);
                    const disabled = !d.online || !d.supported;
                    return (
                      <tr
                        key={d.device_id}
                        className={`transition-colors ${
                          checked ? 'bg-blue-50/55' : 'hover:bg-slate-50/70'
                        } ${disabled ? 'opacity-60' : ''}`}
                      >
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={checked}
                            onChange={() => toggleSelect(d.device_id)}
                            className="rounded accent-blue-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-900">{d.device_name}</span>
                            {d.suggested_edge && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-mono font-bold">
                                AREA PINGGIR
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">{d.host}</div>
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          {!d.online ? (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <WifiOff className="w-3 h-3" /> Offline
                            </span>
                          ) : !d.supported ? (
                            <span className="text-slate-400">{d.error || 'Tidak didukung'}</span>
                          ) : d.min_rssi.active ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                              <ShieldCheck className="w-3 h-3" />
                              Aktif {d.min_rssi.threshold_dbm ?? '?'} dBm ({d.min_rssi.out_of_range || '10s'})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              <ShieldOff className="w-3 h-3" /> Belum dipasang
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-[11px]">
                          {d.online && d.supported ? (
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  d.weak_clients_count > 0
                                    ? 'font-bold text-rose-600'
                                    : 'text-slate-600'
                                }
                              >
                                {d.weak_clients_count} / {d.clients_count} klien
                              </span>
                              {d.worst_rssi_dbm !== null && (
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded ${
                                    d.worst_rssi_dbm < thresholdDbm
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  terlemah {d.worst_rssi_dbm} dBm
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {d.online && d.supported && (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => requestApplyConfirm('apply', [d.device_id], d.device_name)}
                                className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-mono font-bold cursor-pointer"
                                title={`Pasang Min-RSSI ${thresholdDbm} dBm hanya di AP ini`}
                              >
                                {d.min_rssi.active ? 'Update' : 'Tes 1 AP'}
                              </button>
                              {d.min_rssi.active && (
                                <button
                                  type="button"
                                  onClick={() => requestApplyConfirm('remove', [d.device_id], d.device_name)}
                                  className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-mono font-bold cursor-pointer"
                                  title="Cabut rule Min-RSSI dari AP ini"
                                >
                                  Cabut
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDevices.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400 font-mono">
                        Tidak ada AP yang cocok dengan filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="glass-modal-footer px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono text-slate-600">
            Dipilih: <span className="font-bold text-slate-900">{selectedArray.length} AP</span> · Rule:{' '}
            <span className="text-emerald-700 font-semibold">{thresholdDbm}..120 ({outOfRangeSec}s)</span> /{' '}
            <span className="text-rose-700 font-semibold">-120..{thresholdDbm - 1}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => executeApply('apply', selectedArray, true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 hover:bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Simulasi</span>
            </button>
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => requestApplyConfirm('remove', selectedArray)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Cabut Rule</span>
            </button>
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => requestApplyConfirm('apply', selectedArray)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Pasang ke {selectedArray.length} AP</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmText={confirmState?.confirmText || 'Lanjutkan'}
        cancelText="Batal"
        type={confirmState?.type || 'warning'}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (!confirmState) return;
          const { action, targetIds } = confirmState;
          setConfirmState(null);
          executeApply(action, targetIds, false);
        }}
      />

      <ActionProgressModal state={progress} onClose={closeProgress} />
    </div>
  );
};
