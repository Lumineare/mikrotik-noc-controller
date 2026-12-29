import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ruler,
  X,
  RefreshCw,
  Search,
  AlertTriangle,
  Radio,
  ArrowLeftRight,
  ChevronDown,
  Radar,
  CheckCircle2,
  GitFork,
  Layers,
} from 'lucide-react';
import { api } from '../api/client';
import { FleetDevice } from '../types';
import { ActionProgressModal, useActionProgress } from './ActionProgressModal';

interface FleetRfDistanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  fleet: FleetDevice[];
}

type BandFilter = 'all' | '2g' | '5g';
type EnvProfile = 'corridor' | 'hospital' | 'heavy_wall';
type ProxFilter = 'all' | 'too_close' | 'co_channel' | 'ideal' | 'far';
type ViewTab = 'pairs' | 'per_ap';

export const FleetRfDistanceModal: React.FC<FleetRfDistanceModalProps> = ({
  isOpen,
  onClose,
  fleet,
}) => {
  const [band, setBand] = useState<BandFilter>('all');
  const [env, setEnv] = useState<EnvProfile>('hospital');
  const [proxFilter, setProxFilter] = useState<ProxFilter>('all');
  const [viewTab, setViewTab] = useState<ViewTab>('pairs');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getFleetRfDistances>> | null>(null);
  const [expandedAp, setExpandedAp] = useState<string | null>(null);
  const [scanTargetId, setScanTargetId] = useState<string>('');
  const { progress: actionProgress, runAction, closeProgress } = useActionProgress();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFleetRfDistances({ band, env, window_h: 168 });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat perkiraan jarak antar-AP');
    } finally {
      setLoading(false);
    }
  }, [band, env]);

  useEffect(() => {
    if (!isOpen) return;
    loadData();
  }, [isOpen, loadData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && actionProgress.status === 'idle') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, actionProgress.status]);

  const filteredPairs = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.pairs.filter((p) => {
      if (proxFilter === 'too_close' && p.proximity !== 'too_close') return false;
      if (proxFilter === 'ideal' && p.proximity !== 'ideal') return false;
      if (proxFilter === 'far' && p.proximity !== 'far') return false;
      if (proxFilter === 'co_channel' && !p.co_channel) return false;
      if (!q) return true;
      return (
        p.ap_a_name.toLowerCase().includes(q) ||
        p.ap_b_name.toLowerCase().includes(q) ||
        p.ap_a_host.toLowerCase().includes(q) ||
        p.ap_b_host.toLowerCase().includes(q) ||
        p.ap_a_group.toLowerCase().includes(q) ||
        p.ap_b_group.toLowerCase().includes(q)
      );
    });
  }, [data, search, proxFilter]);

  const filteredPerAp = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.per_ap.filter((a) => {
      if (proxFilter === 'too_close' && a.too_close_count === 0) return false;
      if (proxFilter === 'co_channel' && a.co_channel_count === 0) return false;
      if (proxFilter === 'ideal' && a.nearest?.proximity !== 'ideal') return false;
      if (proxFilter === 'far' && a.nearest?.proximity !== 'far') return false;
      if (!q) return true;
      return (
        a.device_name.toLowerCase().includes(q) ||
        a.host.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.nearest?.peer_name || '').toLowerCase().includes(q)
      );
    });
  }, [data, search, proxFilter]);

  const handleScanOne = async () => {
    if (!scanTargetId) return;
    const target = fleet.find((d) => d.id === scanTargetId);
    const label = target?.name || scanTargetId;
    const res = await runAction(
      {
        loadingTitle: 'Memindai AP Tetangga...',
        loadingMessage: `Menjalankan pemindaian sinyal pada "${label}" (2.4 & 5 GHz ~10 detik) untuk memperkirakan jarak AP sekitar...`,
        successTitle: 'Pemindaian Selesai!',
        errorTitle: 'Gagal Memindai AP',
      },
      async () => {
        const scanRes = await api.scanFleetRfDistances({
          device_ids: [scanTargetId],
          band: band === 'all' ? 'all' : band,
          duration: 5,
        });
        if (!scanRes.ok) {
          const msg = scanRes.results[0]?.errors?.join('; ') || 'AP tidak dapat dipindai';
          throw new Error(msg);
        }
        await loadData();
      }
    );
    if (res.ok) {
      setScanTargetId('');
    }
  };

  if (!isOpen) return null;

  const proxBadge = (prox: 'too_close' | 'ideal' | 'far') => {
    if (prox === 'too_close') {
      return {
        label: 'Terlalu Dekat',
        cls: 'bg-[#fdecef] text-[#c22548] border-[#f5c2cd]',
      };
    }
    if (prox === 'ideal') {
      return {
        label: 'Ideal',
        cls: 'bg-[#e6f7f1] text-[#0b805f] border-[#bce8d8]',
      };
    }
    return {
      label: 'Jauh / Terhalang',
      cls: 'bg-[#eef1f6] text-[#475166] border-[#dfe4ef]',
    };
  };

  const toggleProxFilter = (next: ProxFilter) => {
    setProxFilter((prev) => (prev === next ? 'all' : next));
  };

  const onlineDevices = fleet.filter((d) => d.online);
  const coveragePct =
    data && data.summary.total_devices > 0
      ? Math.round((data.summary.scanned_devices / data.summary.total_devices) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 glass-backdrop"
      onClick={() => actionProgress.status === 'idle' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Jarak dan Tetangga AP"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl max-h-[92vh] rounded-[28px] bg-[#f2f4f8] border border-[#dfe4ef] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#e6eaf2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#eef1f6] text-[#475166] flex items-center justify-center shrink-0">
              <Ruler className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight truncate">
                Jarak &amp; Tetangga AP
              </h2>
              <p className="text-xs text-[#646d7e] truncate mt-0.5">
                Perkiraan jarak antar-AP otomatis dari kekuatan sinyal tanpa perlu atur koordinat denah.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
              title="Muat ulang data jarak AP"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#2574db]' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela jarak AP"
              className="w-9 h-9 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#475166] hover:text-[#11141c] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5 text-xs">
          {/* Error Banner */}
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs font-medium flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Tutup peringatan"
                className="w-7 h-7 rounded-full hover:bg-[#fad8df] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Summary Stat Bento Tiles (clickable quick filters) */}
          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setProxFilter('all')}
                className={`my-card-hover p-3.5 sm:p-4 text-left flex items-center gap-3 cursor-pointer ${
                  proxFilter === 'all' ? 'border-[#9ec5f8] bg-[#f4f9ff]' : ''
                }`}
              >
                <span className="w-9 h-9 rounded-xl bg-[#eef1f6] text-[#3b4459] flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-lg font-extrabold text-[#11141c] tabular-nums leading-none">
                    {data.summary.total_pairs}
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                    Pasangan Terdeteksi
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleProxFilter('too_close')}
                className={`my-card-hover p-3.5 sm:p-4 text-left flex items-center gap-3 cursor-pointer ${
                  proxFilter === 'too_close' ? 'border-[#e79aad] bg-[#fff5f7]' : ''
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    data.summary.too_close_pairs > 0
                      ? 'bg-[#fdecef] text-[#d9385a]'
                      : 'bg-[#eef1f6] text-[#3b4459]'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-lg font-extrabold tabular-nums leading-none ${
                      data.summary.too_close_pairs > 0 ? 'text-[#c22548]' : 'text-[#11141c]'
                    }`}
                  >
                    {data.summary.too_close_pairs}
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                    Terlalu Dekat (&lt;7 m)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleProxFilter('ideal')}
                className={`my-card-hover p-3.5 sm:p-4 text-left flex items-center gap-3 cursor-pointer ${
                  proxFilter === 'ideal' ? 'border-[#8fd5bd] bg-[#f2fbf7]' : ''
                }`}
              >
                <span className="w-9 h-9 rounded-xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-lg font-extrabold text-[#0b805f] tabular-nums leading-none">
                    {data.summary.ideal_pairs}
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                    Jarak Ideal (7–18 m)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => toggleProxFilter('co_channel')}
                className={`my-card-hover p-3.5 sm:p-4 text-left flex items-center gap-3 cursor-pointer ${
                  proxFilter === 'co_channel' ? 'border-[#e6ba71] bg-[#fffbf0]' : ''
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    data.summary.co_channel_pairs > 0
                      ? 'bg-[#fef5e6] text-[#c97a12]'
                      : 'bg-[#eef1f6] text-[#3b4459]'
                  }`}
                >
                  <GitFork className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-lg font-extrabold tabular-nums leading-none ${
                      data.summary.co_channel_pairs > 0 ? 'text-[#b46808]' : 'text-[#11141c]'
                    }`}
                  >
                    {data.summary.co_channel_pairs}
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                    Bentrok Channel
                  </div>
                </div>
              </button>

              <div className="my-card p-3.5 sm:p-4 flex items-center gap-3 col-span-2 sm:col-span-1">
                <span className="w-9 h-9 rounded-xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
                  <Radar className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-lg font-extrabold text-[#11141c] tabular-nums leading-none">
                      {data.summary.scanned_devices}
                      <span className="text-xs font-semibold text-[#646d7e]">
                        /{data.summary.total_devices}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono font-bold text-[#2574db]">
                      {coveragePct}%
                    </span>
                  </div>
                  <div className="text-[11px] text-[#646d7e] font-medium mt-1 truncate">
                    AP Sudah Dipindai
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Controls & Calibration Card */}
          <div className="my-card p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              {/* Left: Search + Band + Calibration */}
              <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search
                    className="w-3.5 h-3.5 text-[#8b95a7] absolute left-3.5 top-2.5"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama AP atau IP..."
                    className="w-full pl-9 pr-3.5 py-2 text-xs font-mono bg-[#f2f4f8] border border-[#e3e7f0] focus:border-[#4a5568] focus:bg-white rounded-full text-[#11141c] placeholder:text-[#8b95a7] placeholder:font-sans focus:outline-none transition-colors"
                  />
                </div>

                {/* Band Pill Selector */}
                <div className="inline-flex items-center p-1 bg-[#f2f4f8] rounded-full border border-[#e6eaf2] text-[11px] font-semibold">
                  {(['all', '2g', '5g'] as BandFilter[]).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBand(b)}
                      className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                        band === b
                          ? 'bg-white text-[#11141c] font-bold shadow-xs'
                          : 'text-[#646d7e] hover:text-[#11141c]'
                      }`}
                    >
                      {b === 'all' ? 'Semua' : b === '2g' ? '2.4 GHz' : '5 GHz'}
                    </button>
                  ))}
                </div>

                {/* Environment Path-Loss Calibration */}
                <select
                  value={env}
                  onChange={(e) => setEnv(e.target.value as EnvProfile)}
                  aria-label="Jenis ruangan untuk perkiraan jarak"
                  title="Penyesuaian redaman dinding gedung"
                  className="px-3.5 py-2 text-xs font-semibold bg-[#f2f4f8] border border-[#e3e7f0] focus:border-[#4a5568] focus:bg-white rounded-full text-[#333c4d] cursor-pointer focus:outline-none transition-colors"
                >
                  <option value="corridor">Koridor Terbuka (n=2.4)</option>
                  <option value="hospital">Gedung Bertembok (n=3.0)</option>
                  <option value="heavy_wall">Beton Tebal (n=3.5)</option>
                </select>

                {/* Status Filter */}
                <select
                  value={proxFilter}
                  onChange={(e) => setProxFilter(e.target.value as ProxFilter)}
                  aria-label="Filter status jarak AP"
                  className="px-3.5 py-2 text-xs font-semibold bg-[#f2f4f8] border border-[#e3e7f0] focus:border-[#4a5568] focus:bg-white rounded-full text-[#333c4d] cursor-pointer focus:outline-none transition-colors"
                >
                  <option value="all">Semua Status</option>
                  <option value="too_close">Terlalu Dekat (&lt;7 m)</option>
                  <option value="co_channel">Bentrok Channel</option>
                  <option value="ideal">Ideal (7–18 m)</option>
                  <option value="far">Jauh (&gt;18 m)</option>
                </select>
              </div>
            </div>

            {/* Bottom Toolbar: View Switch + On-demand Single AP Scan */}
            <div className="pt-2.5 border-t border-[#ebeff5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="inline-flex items-center p-1 bg-[#f2f4f8] rounded-full border border-[#e6eaf2] text-xs font-semibold self-start">
                <button
                  type="button"
                  onClick={() => setViewTab('pairs')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    viewTab === 'pairs'
                      ? 'bg-white text-[#11141c] font-bold shadow-xs'
                      : 'text-[#646d7e] hover:text-[#11141c]'
                  }`}
                >
                  Pasangan AP ({filteredPairs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('per_ap')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    viewTab === 'per_ap'
                      ? 'bg-white text-[#11141c] font-bold shadow-xs'
                      : 'text-[#646d7e] hover:text-[#11141c]'
                  }`}
                >
                  Per AP ({filteredPerAp.length})
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={scanTargetId}
                  onChange={(e) => setScanTargetId(e.target.value)}
                  aria-label="Pilih AP untuk dipindai ulang"
                  className="px-3.5 py-2 text-xs font-mono bg-[#f2f4f8] border border-[#e3e7f0] focus:border-[#4a5568] focus:bg-white rounded-full text-[#333c4d] max-w-[220px] truncate cursor-pointer focus:outline-none transition-colors"
                >
                  <option value="">Pilih 1 AP untuk dipindai...</option>
                  {onlineDevices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleScanOne}
                  disabled={!scanTargetId}
                  className="my-pill-dark inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  title="Pindai sinyal langsung untuk memperbarui tetangga AP terpilih"
                >
                  <Radar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pindai AP</span>
                </button>
              </div>
            </div>
          </div>

          {/* Data List Card */}
          <div className="my-card overflow-hidden">
            {loading && !data ? (
              <div className="py-16 text-center text-xs text-[#646d7e] font-medium">
                <RefreshCw
                  className="w-5 h-5 mx-auto mb-2.5 animate-spin text-[#2574db]"
                  aria-hidden="true"
                />
                Menghitung perkiraan jarak antar-AP dari riwayat pemindaian...
              </div>
            ) : viewTab === 'pairs' ? (
              filteredPairs.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#eef1f6] text-[#646d7e] flex items-center justify-center mx-auto mb-2">
                    <Ruler className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="text-sm font-bold text-[#11141c]">
                    Belum ada pasangan AP yang cocok
                  </div>
                  <p className="text-xs text-[#646d7e] max-w-md mx-auto">
                    Coba ubah filter di atas, gunakan tombol <b>Pindai AP</b>, atau jalankan <b>Optimasi AI</b> agar data tetangga AP terisi.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f7f8fb] text-[#646d7e] text-[10.5px] font-bold uppercase tracking-wider border-b border-[#ebeff5]">
                      <tr>
                        <th className="py-3 pl-5 pr-3">AP A</th>
                        <th className="py-3 px-3">AP B (Tetangga)</th>
                        <th className="py-3 px-3">Band &amp; Channel</th>
                        <th className="py-3 px-3">Sinyal Antar-AP</th>
                        <th className="py-3 px-3 text-right">Perkiraan Jarak</th>
                        <th className="py-3 pl-3 pr-5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebeff5]">
                      {filteredPairs.map((p, idx) => {
                        const badge = proxBadge(p.proximity);
                        return (
                          <tr
                            key={`${p.ap_a_id}-${p.ap_b_id}-${p.band}-${idx}`}
                            className={`transition-colors ${
                              p.proximity === 'too_close'
                                ? 'bg-[#fff7f9] hover:bg-[#fdecef]/60'
                                : 'hover:bg-[#f7f8fb]'
                            }`}
                          >
                            <td className="py-3 pl-5 pr-3">
                              <div className="font-bold text-[#11141c]">{p.ap_a_name}</div>
                              <div className="text-[11px] font-mono text-[#646d7e] mt-0.5">
                                {p.ap_a_host}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-bold text-[#11141c]">{p.ap_b_name}</div>
                              <div className="text-[11px] font-mono text-[#646d7e] mt-0.5">
                                {p.ap_b_host}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                                    p.band === '5g'
                                      ? 'bg-[#e8f2fe] text-[#2574db] border-[#c4ddf9]'
                                      : 'bg-[#eef1f6] text-[#475166] border-[#dfe4ef]'
                                  }`}
                                >
                                  {p.band === '5g' ? '5 GHz' : '2.4 GHz'}
                                </span>
                                <span className="text-[11px] font-mono text-[#475166]">
                                  {p.channel_label}
                                </span>
                              </div>
                              {p.co_channel && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef5e6] text-[#b46808] border border-[#f2d6a2]">
                                  Bentrok Channel
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums">
                              <div className="font-bold text-[#11141c] flex items-center gap-1.5">
                                <span>{p.rssi_dbm} dBm</span>
                                {p.bidirectional && (
                                  <span
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] border border-[#bce8d8]"
                                    title={`Saling terbaca 2 arah: A→B ${p.rssi_ab} dBm, B→A ${p.rssi_ba} dBm`}
                                  >
                                    <ArrowLeftRight className="w-2.5 h-2.5" aria-hidden="true" />
                                  </span>
                                )}
                              </div>
                              {p.bidirectional && (
                                <div className="text-[10.5px] text-[#8b95a7] mt-0.5">
                                  {p.rssi_ab} / {p.rssi_ba} dBm
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap font-mono tabular-nums">
                              <span
                                className={`text-sm font-extrabold ${
                                  p.proximity === 'too_close'
                                    ? 'text-[#c22548]'
                                    : p.proximity === 'ideal'
                                    ? 'text-[#0b805f]'
                                    : 'text-[#475166]'
                                }`}
                              >
                                ~{p.distance_m} m
                              </span>
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredPerAp.length === 0 ? (
              <div className="py-16 px-4 text-center space-y-1.5">
                <div className="w-11 h-11 rounded-2xl bg-[#eef1f6] text-[#646d7e] flex items-center justify-center mx-auto mb-2">
                  <Radio className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="text-sm font-bold text-[#11141c]">
                  Tidak ada AP yang cocok dengan filter
                </div>
                <p className="text-xs text-[#646d7e]">
                  Ubah kata kunci pencarian atau pilih status jarak lainnya.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ebeff5]">
                {filteredPerAp.map((ap) => {
                  const isOpenRow = expandedAp === ap.device_id;
                  const nearestBadge = ap.nearest ? proxBadge(ap.nearest.proximity) : null;
                  return (
                    <div key={ap.device_id} className="bg-white">
                      <button
                        type="button"
                        onClick={() => setExpandedAp(isOpenRow ? null : ap.device_id)}
                        className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left text-xs hover:bg-[#f7f8fb] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-[#eef1f6] text-[#3b4459] flex items-center justify-center shrink-0">
                            <Radio className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[#11141c] text-[13px] truncate">
                              {ap.device_name}
                            </div>
                            <div className="text-[11px] text-[#646d7e] mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono">{ap.host}</span>
                              <span>·</span>
                              <span>{ap.neighbour_count} tetangga</span>
                              {ap.too_close_count > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#c22548] font-bold">
                                    {ap.too_close_count} terlalu dekat
                                  </span>
                                </>
                              )}
                              {ap.co_channel_count > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#b46808] font-bold">
                                    {ap.co_channel_count} bentrok channel
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          {ap.nearest ? (
                            <>
                              <span className="text-[11px] text-[#646d7e] hidden md:inline">
                                Terdekat:{' '}
                                <strong className="text-[#11141c]">{ap.nearest.peer_name}</strong>
                              </span>
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border tabular-nums ${nearestBadge?.cls}`}
                              >
                                ~{ap.nearest.distance_m} m · {ap.nearest.rssi_dbm} dBm
                              </span>
                            </>
                          ) : (
                            <span className="text-[11px] text-[#8b95a7] px-2.5 py-1 rounded-full bg-[#f2f4f8]">
                              Belum ada tetangga
                            </span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 text-[#8b95a7] transition-transform ${
                              isOpenRow ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                      </button>

                      {isOpenRow && ap.neighbours.length > 0 && (
                        <div className="px-4 sm:px-5 pb-4 pt-1 bg-[#f7f8fb] border-t border-[#ebeff5]">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2.5">
                            {ap.neighbours.map((nb, idx) => {
                              const bdg = proxBadge(nb.proximity);
                              return (
                                <div
                                  key={`${nb.peer_id}-${nb.band}-${idx}`}
                                  className="px-3.5 py-2.5 rounded-2xl bg-white border border-[#e6eaf2] flex items-center justify-between gap-2.5 text-[11px]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-[#11141c] truncate">
                                      {nb.peer_name}
                                    </div>
                                    <div className="text-[10.5px] font-mono text-[#646d7e] mt-0.5">
                                      {nb.band === '5g' ? '5 GHz' : '2.4 GHz'} · {nb.rssi_dbm} dBm
                                      {nb.co_channel && (
                                        <span className="text-[#b46808] font-bold">
                                          {' '}
                                          · Bentrok
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold border shrink-0 tabular-nums ${bdg.cls}`}
                                  >
                                    ~{nb.distance_m} m
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-[#e6eaf2] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-[#646d7e] leading-snug">
            Jarak diperkirakan dari kuat sinyal antar-AP (n = {data?.path_loss_n ?? 3.0}). Tembok beton atau ruang radiologi dapat membuat jarak tampak lebih jauh.
            {data && data.summary.unscanned_devices > 0 && (
              <span className="ml-1.5 font-semibold text-[#333c4d]">
                ({data.summary.unscanned_devices} AP belum dipindai)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-xs font-bold transition-colors cursor-pointer shrink-0 self-end sm:self-auto"
          >
            Tutup
          </button>
        </div>
      </div>

      <ActionProgressModal state={actionProgress} onClose={closeProgress} />
    </div>
  );
};
