import React, { useEffect, useMemo, useState } from 'react';
import {
  Wifi,
  KeyRound,
  Plus,
  Edit3,
  Trash2,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { FleetDevice } from '../types';
import { api } from '../api/client';
import { ActionProgressModal, useActionProgress } from './ActionProgressModal';
import { ConfirmModal } from './ConfirmModal';

interface FleetWifiSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  fleet: FleetDevice[];
  initialSelectedIds?: string[];
}

type SyncAction = 'rotate_password' | 'create_ssid' | 'rename_ssid' | 'delete_ssid';

interface FleetSsidItem {
  ssid: string;
  ap_count: number;
  interfaces: number;
  bands: string[];
  profiles: string[];
  device_ids: string[];
  is_master?: boolean;
  master_ap_count?: number;
  master_device_ids?: string[];
}

interface SyncResultItem {
  device_id: string;
  device_name: string;
  host: string;
  status: 'ok' | 'skipped' | 'error';
  actions: string[];
  message: string;
}

export const FleetWifiSyncModal: React.FC<FleetWifiSyncModalProps> = ({
  isOpen,
  onClose,
  fleet,
  initialSelectedIds,
}) => {
  const [action, setAction] = useState<SyncAction>('rotate_password');
  const [targetSsid, setTargetSsid] = useState('');
  const [masterSsid, setMasterSsid] = useState('');
  const [newSsid, setNewSsid] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [securityMode, setSecurityMode] = useState<'password' | 'open'>('password');
  const [bands, setBands] = useState<string[]>(['2g', '5g']);
  const [vlanMode, setVlanMode] = useState<'no-tag' | 'use-tag'>('no-tag');
  const [vlanId, setVlanId] = useState('');
  const [hideSsid, setHideSsid] = useState(false);
  const [addBridge, setAddBridge] = useState(true);
  const [bridgeName, setBridgeName] = useState('bridge1');
  const [removeUnusedProfile, setRemoveUnusedProfile] = useState(true);

  // Target AP selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [apSearch, setApSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');

  // Discovered SSIDs & Master SSIDs
  const [ssids, setSsids] = useState<FleetSsidItem[]>([]);
  const [masterSsids, setMasterSsids] = useState<FleetSsidItem[]>([]);
  const [scanningSsids, setScanningSsids] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);

  // Execution state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncResp, setSyncResp] = useState<{
    dry_run: boolean;
    summary: { total: number; success: number; skipped: number; failed: number };
    results: SyncResultItem[];
  } | null>(null);
  const { progress: actionProgress, runAction, closeProgress } = useActionProgress();
  const [confirmSyncMsg, setConfirmSyncMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      setSelectedIds(new Set(initialSelectedIds));
    } else {
      setSelectedIds(new Set(fleet.filter((d) => d.online).map((d) => d.id)));
    }
    setError(null);
    setSyncResp(null);
  }, [isOpen, initialSelectedIds, fleet]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !running) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, running, onClose]);

  const groups = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of fleet) {
      const g = d.group || 'Default';
      map.set(g, (map.get(g) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [fleet]);

  const visibleFleet = useMemo(() => {
    const q = apSearch.trim().toLowerCase();
    return fleet.filter((d) => {
      if (groupFilter !== 'ALL' && (d.group || 'Default') !== groupFilter) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.host.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [fleet, apSearch, groupFilter]);

  const handleScanSsids = async () => {
    setScanningSsids(true);
    setError(null);
    try {
      const res = await api.getFleetWifiSsids();
      setSsids(res.ssids || []);
      const masters = res.master_ssids || [];
      setMasterSsids(masters);
      setScanNote(
        `Terdeteksi ${res.ssids.length} SSID (${masters.length} Master SSID) dari ${res.scanned_ok}/${res.total_devices} AP.`
      );
      if (!targetSsid && res.ssids.length > 0 && action !== 'create_ssid') {
        setTargetSsid(res.ssids[0].ssid);
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal memindai SSID');
    } finally {
      setScanningSsids(false);
    }
  };

  useEffect(() => {
    if (isOpen && action === 'create_ssid' && masterSsids.length === 0 && !scanningSsids) {
      handleScanSsids();
    }
  }, [isOpen, action]);

  const handlePickMasterSsid = (item: FleetSsidItem | null) => {
    if (!item) {
      setMasterSsid('');
      return;
    }
    setMasterSsid(item.ssid);
    setSelectedIds(new Set(item.device_ids));
  };

  const handlePickDiscoveredSsid = (item: FleetSsidItem) => {
    setTargetSsid(item.ssid);
    setSelectedIds(new Set(item.device_ids));
  };

  const toggleBand = (b: '2g' | '5g') => {
    setBands((prev) => {
      if (prev.includes(b)) {
        return prev.length > 1 ? prev.filter((x) => x !== b) : prev;
      }
      return [...prev, b];
    });
  };

  const toggleDevice = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runSync = async (dryRun: boolean) => {
    setError(null);
    if (!targetSsid.trim()) {
      setError('Nama SSID target wajib diisi.');
      return;
    }
    if (action === 'rename_ssid' && !newSsid.trim()) {
      setError('Nama SSID baru wajib diisi.');
      return;
    }
    if (action === 'rename_ssid' && newSsid.trim() === targetSsid.trim() && !password.trim()) {
      setError('Nama SSID baru sama dengan SSID lama. Isi nama baru atau password baru.');
      return;
    }
    const needsPwd =
      action === 'rotate_password' || (action === 'create_ssid' && securityMode === 'password');
    if (needsPwd && password.trim().length < 8) {
      setError('Password WPA2-PSK minimal 8 karakter.');
      return;
    }
    if (action === 'rename_ssid' && password.trim() && password.trim().length < 8) {
      setError('Jika mengganti password, minimal 8 karakter.');
      return;
    }
    if (selectedIds.size === 0) {
      setError('Pilih minimal 1 AP target.');
      return;
    }

    if (!dryRun) {
      const actionLabel =
        action === 'rotate_password'
          ? `ganti password SSID "${targetSsid.trim()}"`
          : action === 'create_ssid'
          ? `buat Virtual SSID "${targetSsid.trim()}"${masterSsid.trim() ? ` pada Master SSID "${masterSsid.trim()}"` : ''}`
          : action === 'delete_ssid'
          ? `HAPUS Virtual SSID "${targetSsid.trim()}"`
          : `ganti SSID "${targetSsid.trim()}" menjadi "${newSsid.trim()}"${password.trim() ? ' beserta password baru' : ''}`;
      const extraNote =
        action === 'delete_ssid'
          ? ' Seluruh klien yang sedang terhubung ke SSID tersebut akan terputus. Radio master tetap aman dan tidak akan dihapus.'
          : ' Klien yang sedang terhubung ke SSID terkait mungkin perlu menyambung ulang.';
      setConfirmSyncMsg(
        `Terapkan ${actionLabel} ke ${selectedIds.size} AP terpilih?${extraNote}`
      );
      return;
    }

    await executeSync(true);
  };

  const executeSync = async (dryRun: boolean) => {

    setRunning(true);
    setSyncResp(null);
    const loadingLabel =
      action === 'create_ssid'
        ? dryRun
          ? 'Memeriksa Pratinjau Tambah SSID...'
          : 'Menambahkan SSID ke AP Terpilih...'
        : action === 'rotate_password'
        ? dryRun
          ? 'Memeriksa Pratinjau Ganti Password...'
          : 'Menerapkan Password Wi-Fi Baru...'
        : action === 'delete_ssid'
        ? dryRun
          ? 'Memeriksa Pratinjau Hapus SSID...'
          : 'Menghapus SSID dari AP Terpilih...'
        : dryRun
        ? 'Memeriksa Pratinjau Ganti SSID & Sandi...'
        : 'Mengganti SSID & Password di AP Terpilih...';
    try {
      const outcome = await runAction(
        {
          loadingTitle: loadingLabel,
          loadingMessage: `Memproses "${targetSsid.trim()}" pada ${selectedIds.size} AP terpilih...`,
          successTitle: dryRun ? 'Pratinjau Selesai!' : 'Sinkronisasi Wi-Fi Selesai!',
          errorTitle: 'Gagal Menjalankan Sinkronisasi Wi-Fi',
        },
        async () => {
          const res = await api.syncFleetWifi({
            action,
            device_ids: Array.from(selectedIds),
            target_ssid: targetSsid.trim(),
            master_ssid: action === 'create_ssid' && masterSsid.trim() ? masterSsid.trim() : undefined,
            new_ssid: action === 'rename_ssid' ? newSsid.trim() : undefined,
            password: action === 'delete_ssid' ? undefined : password.trim() || undefined,
            security_mode: securityMode,
            bands,
            vlan_mode: vlanMode,
            vlan_id: vlanMode === 'use-tag' && vlanId ? Number(vlanId) : undefined,
            hide_ssid: hideSsid,
            add_bridge: addBridge,
            bridge_name: bridgeName.trim() || 'bridge1',
            remove_unused_profile: action === 'delete_ssid' ? removeUnusedProfile : undefined,
            dry_run: dryRun,
          });
          setSyncResp({
            dry_run: res.dry_run,
            summary: res.summary,
            results: res.results,
          });
          if (!dryRun && res.summary.success > 0 && action !== 'rotate_password') {
            handleScanSsids();
          }
          if (res.summary.success === 0 && res.summary.failed > 0) {
            const firstErr = res.results.find((r) => r.status === 'error')?.message;
            throw new Error(
              `Semua AP gagal diproses (${res.summary.failed}/${res.summary.total}).${
                firstErr ? ` Detail: ${firstErr}` : ''
              }`
            );
          }
        }
      );
      if (!outcome.ok && outcome.error) {
        setError(outcome.error);
      }
    } finally {
      setRunning(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 glass-backdrop"
      onClick={() => !running && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sinkronisasi Wi-Fi Massal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-[28px] bg-[#f2f4f8] border border-[#dfe4ef] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#e6eaf2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
              <Wifi className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight truncate">
                Sinkronisasi Wi-Fi Massal
              </h2>
              <p className="text-xs text-[#646d7e] truncate mt-0.5">
                Tambah, ganti password, ganti nama + sandi baru, atau hapus SSID di banyak AP sekaligus.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={onClose}
            aria-label="Tutup modal Wi-Fi Sync"
            className="w-9 h-9 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#475166] hover:text-[#11141c] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {/* Action Mode Bento Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  id: 'rotate_password',
                  label: 'Ganti Password',
                  sub: 'Ubah sandi WPA2-PSK saja',
                  icon: <KeyRound className="w-5 h-5" aria-hidden="true" />,
                  tint: 'bg-[#e6f7f1] text-[#0e9f77]',
                  activeCls: 'bg-[#d7dfef] border-[#bec9df]',
                },
                {
                  id: 'create_ssid',
                  label: 'Tambah SSID Baru',
                  sub: 'Pasang Virtual AP + VLAN baru',
                  icon: <Plus className="w-5 h-5" aria-hidden="true" />,
                  tint: 'bg-[#e8f2fe] text-[#2574db]',
                  activeCls: 'bg-[#d7dfef] border-[#bec9df]',
                },
                {
                  id: 'rename_ssid',
                  label: 'Ganti SSID & Sandi',
                  sub: 'Ubah ke SSID baru + password baru',
                  icon: <Edit3 className="w-5 h-5" aria-hidden="true" />,
                  tint: 'bg-[#efebfd] text-[#6b5ce7]',
                  activeCls: 'bg-[#d7dfef] border-[#bec9df]',
                },
                {
                  id: 'delete_ssid',
                  label: 'Hapus SSID',
                  sub: 'Hapus Virtual AP di banyak AP',
                  icon: <Trash2 className="w-5 h-5" aria-hidden="true" />,
                  tint: 'bg-[#fdecef] text-[#d9385a]',
                  activeCls: 'bg-[#fdecef] border-[#e79aad]',
                },
              ] as const
            ).map((tab) => {
              const active = action === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAction(tab.id);
                    setSyncResp(null);
                    setError(null);
                  }}
                  className={`text-left p-3.5 rounded-[22px] border flex items-center gap-3 transition-all cursor-pointer ${
                    active
                      ? `${tab.activeCls} shadow-xs`
                      : 'bg-white border-[#e6eaf2] hover:border-[#cfd7e8]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-white/85 text-[#11141c]' : tab.tint
                    }`}
                  >
                    {tab.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-extrabold text-[#11141c] truncate">{tab.label}</div>
                    <div className={`text-[10.5px] mt-0.5 line-clamp-2 ${active ? 'text-[#3b4459]' : 'text-[#646d7e]'}`}>
                      {tab.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs font-medium flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* 2-Column Configuration + Target AP Picker */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Wi-Fi Parameters Card */}
            <div className="lg:col-span-6 my-card p-4 sm:p-5 space-y-3.5 text-xs">
              {/* Scan Existing SSIDs */}
              {action !== 'create_ssid' && (
                <div className="space-y-2.5 pb-3 border-b border-[#eef1f6]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#11141c]">Daftar SSID Terdeteksi</span>
                    <button
                      type="button"
                      onClick={handleScanSsids}
                      disabled={scanningSsids}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[11px] font-mono font-semibold text-[#333c4d] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${scanningSsids ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
                      <span>{scanningSsids ? 'Memindai...' : 'Scan SSID'}</span>
                    </button>
                  </div>
                  {scanNote && <p className="text-[11px] font-mono text-[#646d7e]">{scanNote}</p>}
                  {ssids.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
                      {ssids.map((s) => (
                        <button
                          key={s.ssid}
                          type="button"
                          onClick={() => handlePickDiscoveredSsid(s)}
                          className={`px-3 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer ${
                            targetSsid === s.ssid
                              ? 'bg-[#1b202c] text-white font-bold'
                              : 'bg-[#f2f4f8] text-[#333c4d] hover:bg-[#e6eaf2] font-semibold'
                          }`}
                          title={`Aktif di ${s.ap_count} AP (${s.bands.join('/')})${s.is_master ? ` · Termasuk ${s.master_ap_count || 0} Master Radio` : ' · Virtual AP'} · klik untuk pilih`}
                        >
                          {s.ssid} <span className="opacity-70">({s.ap_count})</span>
                          {s.is_master && action === 'delete_ssid' && (
                            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#fef5e6] text-[#b46808]">
                              Master
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Pick Master SSID Induk */}
              {action === 'create_ssid' && (
                <div className="space-y-2.5 pb-3 border-b border-[#eef1f6]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#11141c]">Master SSID Induk</span>
                    <button
                      type="button"
                      onClick={handleScanSsids}
                      disabled={scanningSsids}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[11px] font-mono font-semibold text-[#333c4d] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${scanningSsids ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
                      <span>{scanningSsids ? 'Memindai...' : 'Scan Master'}</span>
                    </button>
                  </div>
                  {scanNote && <p className="text-[11px] font-mono text-[#646d7e]">{scanNote}</p>}
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
                    <button
                      type="button"
                      onClick={() => handlePickMasterSsid(null)}
                      className={`px-3 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer ${
                        !masterSsid
                          ? 'bg-[#1b202c] text-white font-bold'
                          : 'bg-[#f2f4f8] text-[#333c4d] hover:bg-[#e6eaf2] font-semibold'
                      }`}
                    >
                      Semua Master Radio
                    </button>
                    {masterSsids.map((m) => (
                      <button
                        key={m.ssid}
                        type="button"
                        onClick={() => handlePickMasterSsid(m)}
                        className={`px-3 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer ${
                          masterSsid === m.ssid
                            ? 'bg-[#1b202c] text-white font-bold'
                            : 'bg-[#f2f4f8] text-[#333c4d] hover:bg-[#e6eaf2] font-semibold'
                        }`}
                        title={`Master SSID di ${m.ap_count} AP (${m.bands.join('/')}) · klik untuk pilih Master SSID & AP-nya`}
                      >
                        {m.ssid} <span className="opacity-70">({m.ap_count} · {m.bands.join('/') || 'radio'})</span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#646d7e] leading-relaxed">
                    {masterSsid
                      ? `Virtual SSID baru hanya akan ditambahkan pada radio Master yang menyiarkan "${masterSsid}".`
                      : 'Pilih salah satu Master SSID di atas jika ingin menambahkan Virtual SSID pada radio Master tertentu.'}
                  </p>
                </div>
              )}

              {/* Target SSID */}
              <div className="space-y-1.5">
                <label className="block font-bold text-[#333c4d]">
                  {action === 'create_ssid'
                    ? 'Nama SSID Baru'
                    : action === 'rename_ssid'
                    ? 'SSID Lama (yang akan diganti)'
                    : action === 'delete_ssid'
                    ? 'SSID yang Akan Dihapus'
                    : 'Nama SSID Target (persis)'}
                </label>
                <input
                  type="text"
                  value={targetSsid}
                  onChange={(e) => setTargetSsid(e.target.value)}
                  placeholder={action === 'create_ssid' ? 'Contoh: RSAM-TAMU-2026' : 'Contoh: RSAM-PEGAWAI'}
                  className="w-full px-4 py-2.5 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-xs text-[#11141c] focus:bg-white focus:border-[#4a5568] focus:outline-none"
                />
              </div>

              {/* Delete SSID Options & Safety Notice */}
              {action === 'delete_ssid' && (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[11px] text-[#9b1c38] flex items-start gap-2.5 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-[#d9385a] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Virtual AP dengan nama SSID ini beserta port bridge-nya akan <b>dihapus permanen</b> dari AP terpilih.
                      Radio <b>Master</b> tidak bisa dihapus oleh RouterOS dan akan otomatis dilewati — gunakan tab{' '}
                      <b>Ganti SSID &amp; Sandi</b> jika ingin mengganti nama &amp; password SSID master.
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#f2f4f8] cursor-pointer font-medium text-[#333c4d] text-[11px]">
                    <input
                      type="checkbox"
                      checked={removeUnusedProfile}
                      onChange={(e) => setRemoveUnusedProfile(e.target.checked)}
                      className="accent-[#d9385a]"
                    />
                    <span>Hapus security profile otomatis (sec-*) yang tidak terpakai</span>
                  </label>
                </div>
              )}

              {/* New SSID Name (rename_ssid only) */}
              {action === 'rename_ssid' && (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#333c4d]">Nama SSID Baru</label>
                  <input
                    type="text"
                    value={newSsid}
                    onChange={(e) => setNewSsid(e.target.value)}
                    placeholder="Masukkan nama SSID pengganti"
                    className="w-full px-4 py-2.5 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-xs text-[#11141c] focus:bg-white focus:border-[#4a5568] focus:outline-none"
                  />
                </div>
              )}

              {/* Security Mode */}
              {action === 'create_ssid' && (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#333c4d]">Keamanan</label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#f2f4f8] border border-[#e6eaf2] rounded-full">
                    <button
                      type="button"
                      onClick={() => setSecurityMode('password')}
                      className={`py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        securityMode === 'password'
                          ? 'bg-[#d7dfef] text-[#11141c]'
                          : 'text-[#646d7e] hover:text-[#11141c]'
                      }`}
                    >
                      WPA2-PSK
                    </button>
                    <button
                      type="button"
                      onClick={() => setSecurityMode('open')}
                      className={`py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        securityMode === 'open'
                          ? 'bg-[#d7dfef] text-[#11141c]'
                          : 'text-[#646d7e] hover:text-[#11141c]'
                      }`}
                    >
                      Open (Tanpa Sandi)
                    </button>
                  </div>
                </div>
              )}

              {/* Password Field */}
              {(action === 'rotate_password' ||
                action === 'rename_ssid' ||
                (action === 'create_ssid' && securityMode === 'password')) && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[#333c4d]">
                      Password WPA2-PSK Baru {action === 'rename_ssid' ? '(Opsional)' : ''}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475166] hover:text-[#11141c] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
                    </button>
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="w-full px-4 py-2.5 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-xs text-[#11141c] focus:bg-white focus:border-[#4a5568] focus:outline-none"
                  />
                  {(action === 'rotate_password' || action === 'rename_ssid') && (
                    <div className="mt-1.5 p-2.5 rounded-2xl bg-[#e6f7f1] text-[11px] text-[#08634a] flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#0e9f77] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {action === 'rename_ssid'
                          ? 'Kosongkan password jika hanya ingin mengganti nama SSID. Jika diisi, nama & sandi diterapkan sekaligus secara aman (profile terpisah jika dipakai bersama SSID lain).'
                          : 'Jika security profile dipakai bersama SSID lain, sistem otomatis membuat profile khusus agar SSID lain tidak ikut berubah.'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Extra options for create_ssid */}
              {action === 'create_ssid' && (
                <div className="space-y-3 pt-3 border-t border-[#eef1f6]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-[#333c4d]">Band Radio Master</span>
                    <div className="flex items-center gap-2">
                      {(['2g', '5g'] as const).map((b) => (
                        <label
                          key={b}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f4f8] cursor-pointer font-mono text-[11px] font-semibold text-[#333c4d]"
                        >
                          <input
                            type="checkbox"
                            checked={bands.includes(b)}
                            onChange={() => toggleBand(b)}
                            className="accent-[#2e3748]"
                          />
                          <span>{b === '2g' ? '2.4 GHz' : '5 GHz'}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-[#333c4d]">VLAN Tagging</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={vlanMode}
                        onChange={(e) => setVlanMode(e.target.value as any)}
                        className="px-3 py-1.5 rounded-full bg-[#f2f4f8] border border-[#e3e7f0] font-mono text-xs font-semibold text-[#11141c] focus:outline-none"
                      >
                        <option value="no-tag">Untagged</option>
                        <option value="use-tag">Tag VLAN</option>
                      </select>
                      {vlanMode === 'use-tag' && (
                        <input
                          type="number"
                          value={vlanId}
                          onChange={(e) => setVlanId(e.target.value)}
                          placeholder="VLAN ID"
                          className="w-24 px-3 py-1.5 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-xs text-[#11141c] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f4f8] cursor-pointer font-medium text-[#333c4d]">
                      <input
                        type="checkbox"
                        checked={addBridge}
                        onChange={(e) => setAddBridge(e.target.checked)}
                        className="accent-[#2e3748]"
                      />
                      <span>Tambah ke bridge</span>
                    </label>
                    {addBridge && (
                      <input
                        type="text"
                        value={bridgeName}
                        onChange={(e) => setBridgeName(e.target.value)}
                        className="w-28 px-3 py-1.5 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-[11px] text-[#11141c] focus:bg-white focus:outline-none"
                      />
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f4f8] cursor-pointer font-medium text-[#333c4d]">
                      <input
                        type="checkbox"
                        checked={hideSsid}
                        onChange={(e) => setHideSsid(e.target.checked)}
                        className="accent-[#2e3748]"
                      />
                      <span>Hide SSID</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Target AP Picker Card */}
            <div className="lg:col-span-6 my-card p-4 sm:p-5 flex flex-col text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                <span className="font-extrabold text-[#11141c] text-sm">
                  Target AP{' '}
                  <span className="text-xs font-mono font-bold text-[#2574db] ml-1">
                    ({selectedIds.size}/{fleet.length})
                  </span>
                </span>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(visibleFleet.filter((d) => d.online).map((d) => d.id)))}
                    className="px-2.5 py-1 rounded-full bg-[#e6f7f1] hover:bg-[#d1f0e6] text-[#0b805f] transition-colors cursor-pointer"
                  >
                    Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(visibleFleet.map((d) => d.id)))}
                    className="px-2.5 py-1 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] transition-colors cursor-pointer"
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="px-2.5 py-1 rounded-full text-[#646d7e] hover:bg-[#f2f4f8] hover:text-[#11141c] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#8b95a7] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={apSearch}
                    onChange={(e) => setApSearch(e.target.value)}
                    placeholder="Cari nama atau IP AP..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#f2f4f8] border border-[#e3e7f0] font-mono text-[11px] text-[#11141c] focus:bg-white focus:border-[#4a5568] focus:outline-none"
                  />
                </div>
                <select
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-full bg-[#f2f4f8] border border-[#e3e7f0] font-mono text-[11px] font-semibold text-[#333c4d] max-w-[140px] focus:outline-none"
                >
                  <option value="ALL">Semua Lokasi</option>
                  {groups.map(([g, cnt]) => (
                    <option key={g} value={g}>
                      {g} ({cnt})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-1 min-h-[210px] max-h-64 overflow-y-auto bg-[#f2f4f8] p-2 rounded-2xl border border-[#e6eaf2] space-y-1.5">
                {visibleFleet.map((d) => {
                  const checked = selectedIds.has(d.id);
                  return (
                    <label
                      key={d.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer text-[11px] font-mono border transition-colors ${
                        checked
                          ? 'bg-[#edf2fa] border-[#96a7c2]'
                          : 'bg-white border-transparent hover:border-[#dfe4ef]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDevice(d.id)}
                          className="w-3.5 h-3.5 accent-[#2e3748] shrink-0"
                        />
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            d.online ? 'bg-[#0e9f77]' : 'bg-[#d9385a]'
                          }`}
                        />
                        <span className="font-bold text-[#11141c] truncate">{d.name}</span>
                      </span>
                      <span className="text-[10.5px] text-[#646d7e] shrink-0">{d.host}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Results List Cards */}
          {syncResp && (
            <div className="my-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                <span className="font-extrabold text-[#11141c]">
                  {syncResp.dry_run ? 'Hasil Preview (Dry-Run — belum dikirim ke router)' : 'Hasil Sinkronisasi Wi-Fi'}
                </span>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                    {syncResp.summary.success} berhasil
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#eef1f6] text-[#646d7e] font-semibold">
                    {syncResp.summary.skipped} dilewati
                  </span>
                  {syncResp.summary.failed > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                      {syncResp.summary.failed} gagal
                    </span>
                  )}
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 pr-0.5 text-[11px] font-mono">
                {syncResp.results.map((r) => (
                  <div
                    key={r.device_id}
                    className="rounded-2xl px-3.5 py-2.5 bg-[#f6f8fc] border border-[#ebeff5] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#11141c]">
                        {r.device_name} <span className="font-normal text-[#8b95a7]">({r.host})</span>
                      </div>
                      <div className="text-[#475166] mt-0.5">{r.message}</div>
                      {r.actions.length > 0 && (
                        <div className="text-[10.5px] text-[#646d7e] mt-0.5">
                          {r.actions.join(' · ')}
                        </div>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        r.status === 'ok'
                          ? 'bg-[#e6f7f1] text-[#0b805f]'
                          : r.status === 'skipped'
                          ? 'bg-[#eef1f6] text-[#646d7e]'
                          : 'bg-[#fdecef] text-[#c22548]'
                      }`}
                    >
                      {r.status === 'ok' ? (
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      ) : r.status === 'skipped' ? (
                        <MinusCircle className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      )}
                      {r.status === 'ok' ? 'OK' : r.status === 'skipped' ? 'Lewati' : 'Gagal'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-[#e6eaf2] flex items-center justify-between gap-3 flex-wrap shrink-0">
          <span className="text-xs text-[#646d7e]">
            Disarankan klik <strong className="text-[#11141c]">Pratinjau (Simulasi)</strong> dulu sebelum menerapkan ke AP terpilih.
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={running}
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={running || selectedIds.size === 0}
              onClick={() => runSync(true)}
              className="px-4 py-2 rounded-full bg-[#d7dfef] hover:bg-[#c8d2e6] text-[#11141c] text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : null}
              <span>Pratinjau (Simulasi)</span>
            </button>
            <button
              type="button"
              disabled={running || selectedIds.size === 0}
              onClick={() => runSync(false)}
              className={`px-5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5 ${
                action === 'delete_ssid'
                  ? 'bg-[#d9385a] hover:bg-[#b91c41] text-white'
                  : 'my-pill-dark'
              }`}
            >
              {running ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : action === 'delete_ssid' ? (
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {action === 'delete_ssid'
                  ? `Hapus dari ${selectedIds.size} AP`
                  : `Terapkan ke ${selectedIds.size} AP`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Non-closable Blocking Loading / Error Modal */}
      <ActionProgressModal state={actionProgress} onClose={closeProgress} />

      <ConfirmModal
        isOpen={!!confirmSyncMsg}
        title={action === 'delete_ssid' ? 'Hapus SSID dari AP Terpilih?' : 'Terapkan Sinkronisasi Wi-Fi?'}
        message={confirmSyncMsg || ''}
        confirmText={action === 'delete_ssid' ? `Ya, Hapus dari ${selectedIds.size} AP` : `Terapkan ke ${selectedIds.size} AP`}
        cancelText="Batal"
        type={action === 'delete_ssid' ? 'danger' : 'warning'}
        onConfirm={() => {
          setConfirmSyncMsg(null);
          executeSync(false);
        }}
        onCancel={() => setConfirmSyncMsg(null)}
      />
    </div>
  );
};
