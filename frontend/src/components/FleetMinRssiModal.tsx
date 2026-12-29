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
  Wifi,
  Users,
  MapPin,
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
  const configuredPct =
    summary && summary.reachable_aps > 0
      ? Math.round((summary.configured_aps / summary.reachable_aps) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 glass-backdrop">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Min-RSSI dan Anti-Sticky Client"
        className="w-full max-w-5xl max-h-[92vh] rounded-[28px] bg-[#f2f4f8] border border-[#dfe4ef] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#e6eaf2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#fdecef] text-[#d9385a] flex items-center justify-center shrink-0">
              <Sliders className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight truncate">
                Min-RSSI &amp; Anti-Sticky Client
              </h2>
              <p className="text-xs text-[#646d7e] truncate mt-0.5">
                Putus otomatis klien sinyal lemah di semua SSID (wlan1–wlan4) langsung di hardware AP.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchData(thresholdDbm, true)}
              disabled={loading}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-semibold text-[#333c4d] bg-[#f2f4f8] hover:bg-[#e6eaf2] rounded-full transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Scan Ulang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#475166] hover:text-[#11141c] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Tutup modal Min-RSSI"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5">
          {/* 4 Bento Summary Cards */}
          {summary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="my-card p-4 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[#0b805f] tabular-nums">
                    {configuredPct}%
                  </span>
                </div>
                <div>
                  <div className="text-lg font-extrabold font-mono text-[#11141c] tabular-nums leading-none">
                    {summary.configured_aps}
                    <span className="text-xs font-semibold text-[#8b95a7] ml-1">/ {summary.reachable_aps}</span>
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1">AP Terpasang</div>
                </div>
                <div className="flex items-center gap-1 h-1.5">
                  <div
                    className="h-full rounded-full bg-[#0e9f77] transition-all duration-300"
                    style={{ width: `${Math.max(6, configuredPct)}%` }}
                  />
                  {configuredPct < 100 && <div className="flex-1 h-full rounded-full bg-[#e3e7f0]" />}
                </div>
              </div>

              <div className="my-card p-4 flex flex-col justify-between gap-2.5">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    summary.total_weak_clients > 0
                      ? 'bg-[#fdecef] text-[#d9385a]'
                      : 'bg-[#e6f7f1] text-[#0e9f77]'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <div
                    className={`text-lg font-extrabold font-mono tabular-nums leading-none ${
                      summary.total_weak_clients > 0 ? 'text-[#d9385a]' : 'text-[#0b805f]'
                    }`}
                  >
                    {summary.total_weak_clients}{' '}
                    <span className="text-xs font-semibold text-[#646d7e]">klien</span>
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1">
                    Nyangkut (&lt; {thresholdDbm} dBm)
                  </div>
                </div>
              </div>

              <div className="my-card p-4 flex flex-col justify-between gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-lg font-extrabold font-mono text-[#11141c] tabular-nums leading-none">
                    {summary.total_clients}
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1">Total Klien Aktif</div>
                </div>
              </div>

              <div className="my-card p-4 flex flex-col justify-between gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#fef5e6] text-[#c97a12] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-lg font-extrabold font-mono text-[#c97a12] tabular-nums leading-none">
                    {summary.edge_aps_count}{' '}
                    <span className="text-xs font-semibold text-[#646d7e]">AP</span>
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1">
                    Area Pinggir (auto-kecuali)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Auto-Roam 24h Tonal Hero Banner */}
          <div
            className={`rounded-[24px] p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 border transition-colors ${
              autoRoamEnabled
                ? 'bg-gradient-to-r from-[#d7dfef] to-[#e4eaf6] border-[#bec9df]'
                : 'bg-white border-[#e6eaf2]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  autoRoamEnabled ? 'bg-white/80 text-[#11141c]' : 'bg-[#eef1f6] text-[#475166]'
                }`}
              >
                <Footprints className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold text-[#11141c]">
                    Auto-Roam 24 Jam ke AP Terdekat
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                      autoRoamEnabled
                        ? 'bg-[#e6f7f1] text-[#0b805f]'
                        : 'bg-[#eef1f6] text-[#646d7e]'
                    }`}
                  >
                    {autoRoamEnabled ? `AKTIF · <= ${autoRoamThr} dBm / ${autoRoamInterval}m` : 'NONAKTIF'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#475166] mt-0.5 flex flex-wrap items-center gap-2">
                  {autoRoamMeta?.last_run_at && (
                    <span>
                      Terakhir: {autoRoamMeta.last_run_at} ({autoRoamMeta.kicked} kick)
                    </span>
                  )}
                  {!autoRoamMeta?.last_run_at && (
                    <span className="font-sans">
                      Pindahkan klien sticky otomatis tanpa restart radio.
                    </span>
                  )}
                </div>
                {autoRoamMsg && (
                  <div className="text-[11px] font-semibold text-[#1b202c] mt-1">{autoRoamMsg}</div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={runningAutoRoam}
                onClick={handleRunAutoRoamNow}
                className="my-pill-cta px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {runningAutoRoam ? 'Menjalankan...' : 'Kick Roam Sekarang'}
              </button>
              <button
                type="button"
                disabled={savingAutoRoam}
                onClick={() => handleToggleAutoRoam(!autoRoamEnabled)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  autoRoamEnabled
                    ? 'bg-[#1b202c] hover:bg-[#2a3142] text-white'
                    : 'bg-[#0e9f77] hover:bg-[#0b8a67] text-white'
                }`}
              >
                {autoRoamEnabled ? 'Matikan' : 'Aktifkan 24 Jam'}
              </button>
            </div>
          </div>

          {/* Controls Card */}
          <div className="my-card p-4 sm:px-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#333c4d] mr-1">Batas Min-RSSI:</span>
                {PRESETS.map((p) => (
                  <button
                    key={p.dbm}
                    type="button"
                    onClick={() => {
                      setThresholdDbm(p.dbm);
                      fetchData(p.dbm, true);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-mono font-bold transition-colors cursor-pointer ${
                      thresholdDbm === p.dbm
                        ? 'bg-[#d9385a] text-white shadow-xs'
                        : 'bg-[#f2f4f8] text-[#475166] hover:bg-[#e6eaf2]'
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
                  className="w-[70px] px-3 py-1.5 text-xs font-mono font-bold bg-[#f2f4f8] border border-[#e3e7f0] rounded-full text-[#11141c] text-center focus:bg-white focus:border-[#4a5568] focus:outline-none"
                  title="Batas custom (-90 sampai -60 dBm)"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-2 text-[#475166] font-medium">
                  <span>Toleransi</span>
                  <select
                    value={outOfRangeSec}
                    onChange={(e) => setOutOfRangeSec(Number(e.target.value))}
                    className="px-3 py-1.5 text-xs font-mono font-semibold bg-[#f2f4f8] border border-[#e3e7f0] rounded-full text-[#11141c] focus:outline-none focus:border-[#4a5568]"
                  >
                    <option value={5}>5 detik</option>
                    <option value={10}>10 detik (default)</option>
                    <option value={15}>15 detik</option>
                    <option value={20}>20 detik</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#333c4d] font-medium cursor-pointer select-none px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] transition-colors">
                  <input
                    type="checkbox"
                    checked={kickExisting}
                    onChange={(e) => setKickExisting(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-[#d9385a]"
                  />
                  <span>Langsung kick klien lemah</span>
                </label>
              </div>
            </div>

            {/* Quick Select Pills + Filter Rail + Search */}
            <div className="pt-2.5 border-t border-[#eef1f6] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={selectIndoorOnly}
                  className="px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] font-semibold transition-colors cursor-pointer"
                >
                  Pilih Indoor Saja
                </button>
                <button
                  type="button"
                  onClick={selectWeakOnly}
                  className="px-3 py-1.5 rounded-full bg-[#fdecef] hover:bg-[#fad8df] text-[#c22548] font-bold transition-colors cursor-pointer"
                >
                  Hanya AP Klien Lemah
                </button>
                <button
                  type="button"
                  onClick={selectAllSupported}
                  className="px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] font-semibold transition-colors cursor-pointer"
                >
                  Semua AP
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 rounded-full text-[#646d7e] hover:bg-[#f2f4f8] hover:text-[#11141c] font-semibold transition-colors cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-0.5 rounded-full bg-[#f2f4f8] p-1 border border-[#e6eaf2] text-[11px] font-mono">
                  {(['all', 'weak', 'unconfigured', 'active'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilterMode(m)}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        filterMode === m
                          ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                          : 'text-[#646d7e] hover:text-[#11141c]'
                      }`}
                    >
                      {m === 'all' ? 'Semua' : m === 'weak' ? 'Ada Lemah' : m === 'unconfigured' ? 'Belum Pasang' : 'Aktif'}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8b95a7] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari AP / IP..."
                    className="pl-8 pr-3.5 py-1.5 text-xs font-mono bg-[#f2f4f8] border border-[#e3e7f0] rounded-full text-[#11141c] placeholder:text-[#8b95a7] w-44 focus:bg-white focus:outline-none focus:border-[#4a5568]"
                  />
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs font-medium flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {applyResult && (
            <div className="my-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 font-extrabold text-[#11141c]">
                  {applyResult.dry_run ? (
                    <Eye className="w-4 h-4 text-[#2574db]" aria-hidden="true" />
                  ) : applyResult.summary.failed === 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0e9f77]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[#c97a12]" aria-hidden="true" />
                  )}
                  <span>
                    {applyResult.dry_run
                      ? `Hasil Simulasi (${applyResult.summary.targeted} AP)`
                      : `Hasil ${applyResult.action === 'remove' ? 'Cabut' : 'Pasang'} Min-RSSI`}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                    OK: {applyResult.summary.applied}
                  </span>
                  {applyResult.summary.skipped > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eef1f6] text-[#646d7e] font-semibold">
                      Skip: {applyResult.summary.skipped}
                    </span>
                  )}
                  {applyResult.summary.failed > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                      Gagal: {applyResult.summary.failed}
                    </span>
                  )}
                  {applyResult.dry_run ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e8f2fe] text-[#2574db] font-bold">
                      Akan kick: {applyResult.summary.would_kick_clients} klien
                    </span>
                  ) : (
                    applyResult.summary.kicked_clients > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                        Di-kick: {applyResult.summary.kicked_clients} klien
                      </span>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setApplyResult(null)}
                    className="w-6 h-6 rounded-full hover:bg-[#eef1f6] flex items-center justify-center text-[#646d7e] hover:text-[#11141c] cursor-pointer"
                    aria-label="Tutup hasil eksekusi"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-[#eef1f6] text-[11px] font-mono">
                {applyResult.results.map((r) => (
                  <div key={r.device_id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[#11141c] font-semibold truncate">{r.device_name}</span>
                    <span className={r.ok ? 'text-[#0b805f]' : 'text-[#c22548]'}>{r.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Device List Cards (Material You style) */}
          {loading && devices.length === 0 ? (
            <div className="my-card py-14 text-center text-xs font-mono text-[#646d7e] flex flex-col items-center gap-2.5">
              <RefreshCw className="w-6 h-6 animate-spin text-[#4a5568]" aria-hidden="true" />
              <span>Memindai Access-List &amp; klien lemah di seluruh AP...</span>
            </div>
          ) : filteredDevices.length === 0 ? (
            <div className="my-card py-10 text-center text-xs text-[#646d7e] font-mono">
              Tidak ada AP yang cocok dengan filter.
            </div>
          ) : (
            <div className="space-y-2 pb-1">
              {filteredDevices.map((d) => {
                const checked = selectedIds.has(d.device_id);
                const disabled = !d.online || !d.supported;
                const iconBoxClass = !d.online || !d.supported
                  ? 'bg-[#eef1f6] text-[#8b95a7]'
                  : d.min_rssi.active
                  ? 'bg-[#e6f7f1] text-[#0e9f77]'
                  : d.weak_clients_count > 0
                  ? 'bg-[#fdecef] text-[#d9385a]'
                  : 'bg-[#eef1f6] text-[#475166]';

                return (
                  <div
                    key={d.device_id}
                    onClick={() => !disabled && toggleSelect(d.device_id)}
                    className={`rounded-[20px] px-4 py-3 flex flex-wrap md:flex-nowrap items-center gap-3 border transition-all ${
                      disabled ? 'opacity-60 cursor-default' : 'cursor-pointer'
                    } ${
                      checked
                        ? 'bg-[#edf2fa] border-[#7c8ea9] ring-1 ring-[#7c8ea9]/30'
                        : 'bg-white border-[#e6eaf2] hover:border-[#cfd7e8]'
                    }`}
                  >
                    {/* Checkbox + Tonal Icon Box + Name */}
                    <div className="flex items-center gap-3 flex-1 min-w-[230px]">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelect(d.device_id)}
                        aria-label={`Pilih ${d.device_name}`}
                        className="w-4 h-4 rounded-md border-[#cbd2e1] accent-[#2e3748] cursor-pointer shrink-0"
                      />

                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${iconBoxClass}`}>
                        {!d.online ? (
                          <WifiOff className="w-4 h-4" aria-hidden="true" />
                        ) : d.min_rssi.active ? (
                          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        ) : d.weak_clients_count > 0 ? (
                          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Wifi className="w-4 h-4" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13px] font-extrabold text-[#11141c] truncate">
                            {d.device_name}
                          </span>
                          {d.suggested_edge && (
                            <span className="px-2 py-0.5 rounded-full bg-[#fef5e6] text-[#c97a12] text-[9.5px] font-mono font-bold">
                              AREA PINGGIR
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-[#646d7e] mt-0.5">{d.host}</div>
                      </div>
                    </div>

                    {/* Rule Status Pill */}
                    <div className="w-auto md:w-48 font-mono text-[11px] shrink-0">
                      {!d.online ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef1f6] text-[#646d7e] font-semibold">
                          <WifiOff className="w-3 h-3" aria-hidden="true" /> Offline
                        </span>
                      ) : !d.supported ? (
                        <span className="text-[#8b95a7]">{d.error || 'Tidak didukung'}</span>
                      ) : d.min_rssi.active ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          Aktif {d.min_rssi.threshold_dbm ?? '?'} dBm ({d.min_rssi.out_of_range || '10s'})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f4f8] text-[#646d7e] font-semibold">
                          <ShieldOff className="w-3 h-3" aria-hidden="true" /> Belum dipasang
                        </span>
                      )}
                    </div>

                    {/* Weak Clients Strip */}
                    <div className="w-auto md:w-48 font-mono text-[11px] shrink-0">
                      {d.online && d.supported ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={
                              d.weak_clients_count > 0
                                ? 'font-extrabold text-[#d9385a]'
                                : 'font-semibold text-[#475166]'
                            }
                          >
                            {d.weak_clients_count} / {d.clients_count} klien
                          </span>
                          {d.worst_rssi_dbm !== null && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                d.worst_rssi_dbm < thresholdDbm
                                  ? 'bg-[#fdecef] text-[#c22548]'
                                  : 'bg-[#eef1f6] text-[#646d7e]'
                              }`}
                            >
                              {d.worst_rssi_dbm} dBm
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#8b95a7]">-</span>
                      )}
                    </div>

                    {/* Quick Pill Actions */}
                    <div
                      className="flex items-center gap-1.5 shrink-0 ml-auto md:ml-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {d.online && d.supported && (
                        <>
                          <button
                            type="button"
                            onClick={() => requestApplyConfirm('apply', [d.device_id], d.device_name)}
                            className="px-3 py-1.5 rounded-full bg-[#e8f2fe] hover:bg-[#d6e8fd] text-[#2574db] text-[11px] font-mono font-bold transition-colors cursor-pointer"
                            title={`Pasang Min-RSSI ${thresholdDbm} dBm hanya di AP ini`}
                          >
                            {d.min_rssi.active ? 'Update' : 'Tes 1 AP'}
                          </button>
                          {d.min_rssi.active && (
                            <button
                              type="button"
                              onClick={() => requestApplyConfirm('remove', [d.device_id], d.device_name)}
                              className="px-3 py-1.5 rounded-full bg-[#fdecef] hover:bg-[#fad8df] text-[#c22548] text-[11px] font-mono font-bold transition-colors cursor-pointer"
                              title="Cabut rule Min-RSSI dari AP ini"
                            >
                              Cabut
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-[#e6eaf2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-wrap text-xs font-mono text-[#646d7e]">
            <span>
              Dipilih: <strong className="text-[#11141c]">{selectedArray.length} AP</strong>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] text-[11px] font-bold">
              Allow {thresholdDbm}..120 ({outOfRangeSec}s)
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] text-[11px] font-bold">
              Reject -120..{thresholdDbm - 1}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => executeApply('apply', selectedArray, true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simulasi</span>
            </button>
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => requestApplyConfirm('remove', selectedArray)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fdecef] hover:bg-[#fad8df] text-[#c22548] text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cabut Rule</span>
            </button>
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => requestApplyConfirm('apply', selectedArray)}
              className="my-pill-dark flex items-center gap-1.5 px-5 py-2 text-xs cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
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
