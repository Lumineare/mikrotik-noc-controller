import React, { useEffect, useMemo, useState } from 'react';
import { Activity, SignalHigh, RefreshCw, AlertTriangle, CheckCircle2, Search, ChevronDown } from 'lucide-react';
import { api } from '../api/client';
import capAcImg from '../assets/mikrotik-cap-ac.png';

type Bucket = { lo: number; hi: number | null; count: number; pct: number };

interface ApCoverage {
  id: string;
  name: string;
  host: string;
  samples: number;
  clients: number;
  median_dbm: number | null;
  weak_pct: number | null;
}

interface Diag {
  ok: boolean;
  error?: string;
  device_id?: string;
  scope?: 'fleet' | 'device';
  generated_at: string;
  window_h: number;
  quality: {
    buckets: Bucket[];
    samples: number;
    avg_pct: number;
    measured_retry: boolean;
    worst: { mac: string; band: string; pct: number; samples: number }[];
    live: { mac: string; interface: string; ccq_pct: number | null }[];
    bands?: Record<string, { samples: number; buckets: Bucket[]; avg_pct: number }>;
    source: string;
  };
  signal: {
    buckets: Bucket[];
    live: { mac: string; interface: string; rssi: number | null; rssi_avg?: number | null; samples?: number }[];
    median_dbm: number | null;
    weak_pct: number;
    clients: number;
    source: string;
  };
  density: { need_improvement: boolean; title: string; detail: string };
  aps: ApCoverage[];
}

const label = (b: Bucket, unit = '%') =>
  b.hi === null ? `${b.lo}${unit}+` : `${b.lo}-${b.hi}${unit}`;

const barColor = (b: Bucket) => {
  if (b.lo >= 20) return 'bg-rose-500';
  if (b.lo >= 10) return 'bg-amber-400';
  return 'bg-emerald-500';
};

export const WifiDiagnostics: React.FC<{
  deviceId?: string;
  deviceName?: string;
  fleet?: boolean;
}> = ({ deviceId, deviceName, fleet = false }) => {
  const [d, setD] = useState<Diag | null>(null);
  const [busy, setBusy] = useState(false);
  const [band, setBand] = useState<'all' | '2g' | '5g'>('all');
  const [selectedDevice, setSelectedDevice] = useState<string>(fleet ? 'all' : deviceId || 'all');

  // AP Deployment Density readability controls
  const [zoneFilter, setZoneFilter] = useState<'all' | 'weak' | 'mid' | 'good'>('all');
  const [apSearch, setApSearch] = useState('');
  const [hoveredAp, setHoveredAp] = useState<ApCoverage | null>(null);
  const [showNoData, setShowNoData] = useState(false);

  useEffect(() => {
    setSelectedDevice(fleet ? 'all' : deviceId || 'all');
  }, [deviceId, fleet]);

  const load = async (target?: string) => {
    const dev = target ?? selectedDevice;
    setBusy(true);
    try {
      const q = dev && dev !== 'all' ? `?device=${encodeURIComponent(dev)}` : '?device=all';
      setD(await api.getWifiDiagnostics(q));
    } catch {
      setD(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    load(selectedDevice);
    const t = setInterval(() => load(selectedDevice), 10000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDevice]);

  const measuredAps = useMemo(() => {
    if (!d?.aps) return [];
    return d.aps
      .filter((a) => a.median_dbm != null)
      .sort((a, b) => (a.median_dbm ?? 0) - (b.median_dbm ?? 0)); // terlemah di atas
  }, [d?.aps]);

  const unmeasuredAps = useMemo(() => {
    if (!d?.aps) return [];
    return d.aps.filter((a) => a.median_dbm == null);
  }, [d?.aps]);

  const zoneCounts = useMemo(() => {
    let weak = 0;
    let mid = 0;
    let good = 0;
    for (const a of measuredAps) {
      const r = a.median_dbm!;
      if (r < -75) weak += 1;
      else if (r < -65) mid += 1;
      else good += 1;
    }
    return { all: measuredAps.length, weak, mid, good };
  }, [measuredAps]);

  const filteredAps = useMemo(() => {
    const q = apSearch.trim().toLowerCase();
    return measuredAps.filter((a) => {
      const r = a.median_dbm!;
      if (zoneFilter === 'weak' && !(r < -75)) return false;
      if (zoneFilter === 'mid' && !(r >= -75 && r < -65)) return false;
      if (zoneFilter === 'good' && !(r >= -65)) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.host.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [measuredAps, zoneFilter, apSearch]);

  if (!d || !d.ok) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm text-xs font-mono text-slate-500">
        {d?.error ? `Diagnostik WiFi gagal: ${d.error}` : 'Memuat diagnostik WiFi...'}
      </div>
    );
  }

  const series = band === 'all' ? null : d.quality.bands?.[band];
  const bars = series ? series.buckets : d.quality.buckets;
  const samples = series ? series.samples : d.quality.samples;
  const avgPct = series ? series.avg_pct : d.quality.avg_pct;
  const pos = (dbm: number) => Math.max(2, Math.min(98, ((dbm + 90) / 60) * 100));

  const healthyPct = Math.round(
    bars.filter((b) => b.lo < 10).reduce((acc, b) => acc + b.pct, 0) * 10
  ) / 10;
  const moderatePct = Math.round(
    bars.filter((b) => b.lo >= 10 && b.lo < 20).reduce((acc, b) => acc + b.pct, 0) * 10
  ) / 10;
  const stressedPct = Math.round(
    bars.filter((b) => b.lo >= 20).reduce((acc, b) => acc + b.pct, 0) * 10
  ) / 10;

  const segColor = (b: Bucket) => {
    if (b.lo < 5) return 'bg-emerald-500';
    if (b.lo < 10) return 'bg-emerald-400';
    if (b.lo < 15) return 'bg-amber-400';
    if (b.lo < 20) return 'bg-amber-500';
    if (b.lo < 35) return 'bg-rose-400';
    return 'bg-rose-600';
  };
  const segText = (b: Bucket) => {
    if (b.lo < 10) return 'text-emerald-700';
    if (b.lo < 20) return 'text-amber-700';
    return 'text-rose-700';
  };

  const activeScopeLabel =
    selectedDevice === 'all'
      ? `Semua AP (${d.aps.length})`
      : d.aps.find((a) => a.id === selectedDevice)?.name || deviceName || selectedDevice;

  return (
    <section aria-label="Diagnostik Wi-Fi Armada" className="space-y-4">
      {/* Panel 1: Link Quality */}
      <div className="my-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-10 h-10 rounded-2xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-[#11141c] tracking-tight">
                  Kualitas Link
                </h2>
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#eef1f6] text-[#475166] font-semibold">
                  100 − CCQ · estimasi
                </span>
              </div>
              <div className="text-xs text-[#646d7e] mt-0.5 tabular-nums">
                {samples.toLocaleString()} sampel dalam {d.window_h} jam terakhir
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {fleet ? (
              <select
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                aria-label="Pilih cakupan AP untuk Link Quality"
                className="font-mono text-xs font-semibold bg-[#f2f4f8] border border-[#e3e7f0] rounded-full px-3.5 py-1.5 text-[#11141c] max-w-[230px] focus:outline-none focus:border-[#4a5568]"
              >
                <option value="all">Semua AP ({d.aps.length} AP)</option>
                {d.aps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-medium text-[#646d7e]">{activeScopeLabel}</span>
            )}

            <div className="flex items-center gap-0.5 bg-[#f2f4f8] p-1 rounded-full border border-[#e6eaf2]">
              {(['2g', '5g', 'all'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setBand(k)}
                  className={`px-3 py-1 rounded-full text-[11px] font-mono transition-colors ${
                    band === k
                      ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                      : 'text-[#646d7e] hover:text-[#11141c]'
                  }`}
                >
                  {k === 'all' ? 'Semua' : k === '2g' ? '2.4 GHz' : '5 GHz'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => load()}
              className="w-8 h-8 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] flex items-center justify-center transition-colors"
              title="Muat ulang"
              aria-label="Muat ulang diagnostik WiFi"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#3b4459] ${busy ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Proportional distribution strip + 3-zone summary */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
            <div className="flex items-center gap-4 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[#475166]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0e9f77]" aria-hidden="true" />
                <span>Stabil (0–10%)</span>
                <strong className="text-[#0b805f] font-mono tabular-nums">{healthyPct}%</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#475166]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#e39b2d]" aria-hidden="true" />
                <span>Sedang (10–20%)</span>
                <strong className="text-[#c97a12] font-mono tabular-nums">{moderatePct}%</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#475166]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#d9385a]" aria-hidden="true" />
                <span>Tertekan (&gt;20%)</span>
                <strong className="text-[#c22548] font-mono tabular-nums">{stressedPct}%</strong>
              </span>
            </div>
            <span className="text-[#646d7e] font-mono tabular-nums">
              Rata-rata:{' '}
              <strong className={avgPct >= 20 ? 'text-[#c22548]' : avgPct >= 10 ? 'text-[#c97a12]' : 'text-[#0b805f]'}>
                {avgPct}%
              </strong>
            </span>
          </div>

          {/* Thick Segmented Pill Stacked Bar */}
          <div
            className="w-full h-3.5 rounded-full bg-[#eef1f6] overflow-hidden flex gap-1 p-0.5"
            role="img"
            aria-label={`Distribusi tekanan link: Stabil ${healthyPct}%, Sedang ${moderatePct}%, Tertekan ${stressedPct}%`}
          >
            {bars.map((b) =>
              b.pct > 0 ? (
                <div
                  key={String(b.lo)}
                  className={`h-full rounded-full transition-all duration-300 ${segColor(b)}`}
                  style={{ width: `${b.pct}%` }}
                  title={`${label(b)}: ${b.pct}% (${b.count.toLocaleString()} sampel)`}
                />
              ) : null
            )}
          </div>

          {/* 6 Soft Rounded Bento Bucket Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {bars.map((b) => (
              <div
                key={String(b.lo)}
                className="px-3.5 py-3 rounded-2xl bg-[#f6f8fc] border border-[#ebeff5] flex flex-col justify-between gap-2"
                title={`${b.count.toLocaleString()} sampel di rentang ${label(b)}`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#475166] font-semibold">
                    <span className={`w-2 h-2 rounded-full ${segColor(b)}`} aria-hidden="true" />
                    {label(b)}
                  </span>
                  <span className="text-[#8b95a7] tabular-nums">{b.count.toLocaleString()}</span>
                </div>
                <span className={`text-base font-extrabold font-mono tabular-nums ${segText(b)}`}>{b.pct}%</span>
                <div className="w-full h-1.5 bg-[#e3e7f0] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${segColor(b)}`}
                    style={{ width: `${Math.min(100, Math.max(4, b.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {d.quality.worst.length > 0 && (
          <div className="mt-4 pt-3.5 border-t border-[#eef1f6]">
            <div className="text-xs font-semibold text-[#646d7e] mb-2">
              Klien paling tertekan ({activeScopeLabel}, rata-rata {d.window_h}j)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {d.quality.worst.map((w) => (
                <span
                  key={w.mac + w.band}
                  className={`text-[11px] font-mono px-3 py-1 rounded-full font-semibold tabular-nums ${
                    w.pct >= 20 ? 'bg-[#fdecef] text-[#c22548]' : 'bg-[#eef1f6] text-[#475166]'
                  }`}
                  title={`${w.samples} sampel`}
                >
                  {w.mac} · {w.band} · {w.pct}%
                </span>
              ))}
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-[#646d7e] leading-relaxed">
          Tekanan link = 100 − TX CCQ (makin kecil makin stabil; &gt;20% menandakan interferensi/retransmisi tinggi).
        </p>
      </div>

      {/* Panel 2: AP Deployment Density */}
      <div className="my-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
              <SignalHigh className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight">
                Sebaran Sinyal AP
              </h2>
              <p className="text-xs text-[#646d7e] mt-0.5">
                {measuredAps.length} AP terukur · makin ke kanan sinyal klien makin kuat
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#eef1f6] text-xs font-mono font-bold text-[#333c4d] tabular-nums">
            Median {d.signal.median_dbm ?? '-'} dBm · {d.signal.clients} klien
          </span>
        </div>

        {/* Soft Rounded Chart Instrument Frame */}
        <div className="rounded-[22px] border border-[#e6eaf2] overflow-hidden bg-[#f8f9fc]">
          <div className="px-3 pt-3 pb-1.5">
            <div className="relative h-32">
              <div className="absolute inset-x-0 top-0 bottom-6 rounded-2xl overflow-hidden bg-white border border-[#e6eaf2]">
                <div className="absolute inset-y-0 left-0 bg-[#fdecef]/80" style={{ width: `${pos(-75)}%` }} />
                <div
                  className="absolute inset-y-0 bg-[#fef5e6]/80"
                  style={{ left: `${pos(-75)}%`, width: `${pos(-65) - pos(-75)}%` }}
                />
                <div className="absolute inset-y-0 right-0 bg-[#e6f7f1]/75" style={{ left: `${pos(-65)}%` }} />
                {[-90, -80, -70, -60, -50, -40, -30].map((t) => (
                  <div
                    key={t}
                    className="absolute inset-y-0 border-l border-dashed border-[#dde2ec]"
                    style={{ left: `${pos(t)}%` }}
                  />
                ))}
              </div>

              {measuredAps.map((ap, i) => {
                const rssi = Math.round(ap.median_dbm!);
                const isHovered = hoveredAp?.id === ap.id;
                const row = i % 3;
                const ringCls =
                  rssi >= -65
                    ? 'ring-[#0e9f77]'
                    : rssi >= -75
                    ? 'ring-[#e39b2d]'
                    : 'ring-[#d9385a]';
                return (
                  <button
                    key={ap.id}
                    type="button"
                    onMouseEnter={() => setHoveredAp(ap)}
                    onMouseLeave={() => setHoveredAp((cur) => (cur?.id === ap.id ? null : cur))}
                    onClick={() => {
                      setHoveredAp(ap);
                      setApSearch(ap.name);
                      setZoneFilter('all');
                    }}
                    style={{ left: `${pos(rssi)}%`, top: 8 + row * 29 }}
                    title={`${ap.name} · ${rssi} dBm · ${ap.clients} klien`}
                    aria-label={`${ap.name}: ${rssi} dBm, ${ap.clients} klien`}
                    className={`absolute -translate-x-1/2 w-6 h-6 rounded-full bg-white p-[1px] ring-2 transition-transform ${
                      isHovered ? 'scale-125 z-20 ring-[#11141c]' : `hover:scale-125 z-10 ${ringCls}`
                    }`}
                  >
                    <img
                      src={capAcImg}
                      alt=""
                      width={24}
                      height={24}
                      draggable={false}
                      className="w-full h-full object-contain rounded-full pointer-events-none select-none"
                    />
                  </button>
                );
              })}

              {measuredAps.length === 0 && (
                <div className="absolute inset-0 bottom-6 flex items-center justify-center text-xs font-mono text-[#8b95a7]">
                  Belum ada AP terukur (tunggu sampel RF)
                </div>
              )}

              {/* dBm axis */}
              <div className="absolute inset-x-0 bottom-0 h-5">
                {[-90, -80, -70, -60, -50, -40, -30].map((t) => (
                  <span
                    key={t}
                    className="absolute -translate-x-1/2 text-[10px] font-mono text-[#646d7e] top-1 tabular-nums"
                    style={{ left: `${pos(t)}%` }}
                  >
                    {t}
                  </span>
                ))}
                <span className="absolute right-0 top-1 text-[10px] font-mono text-[#8b95a7]">dBm</span>
              </div>
            </div>
          </div>

          {/* Hover info strip */}
          <div
            className={`px-4 py-2 text-xs font-mono border-t border-[#e6eaf2] flex items-center justify-between gap-2 transition-colors ${
              hoveredAp ? 'bg-[#d7dfef] text-[#11141c]' : 'bg-white text-[#646d7e]'
            }`}
          >
            {hoveredAp ? (
              <>
                <span className="font-bold truncate">{hoveredAp.name}</span>
                <span className="shrink-0 tabular-nums font-semibold">
                  {Math.round(hoveredAp.median_dbm!)} dBm · {hoveredAp.clients} klien
                  {hoveredAp.weak_pct != null ? ` · ${hoveredAp.weak_pct}% lemah` : ''}
                </span>
              </>
            ) : (
              <span className="truncate font-sans">Arahkan kursor ke ikon AP atau kartu di bawah untuk detail sinyal</span>
            )}
          </div>
        </div>

        {/* Full-Pill Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap text-xs font-mono">
            <button
              type="button"
              onClick={() => setZoneFilter('all')}
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                zoneFilter === 'all'
                  ? 'bg-[#1b202c] text-white font-bold'
                  : 'bg-[#f2f4f8] text-[#475166] hover:bg-[#e6eaf2]'
              }`}
            >
              Semua ({zoneCounts.all})
            </button>
            <button
              type="button"
              onClick={() => setZoneFilter('weak')}
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                zoneFilter === 'weak'
                  ? 'bg-[#d9385a] text-white font-bold'
                  : 'bg-[#fdecef] text-[#c22548] hover:bg-[#fad8df] font-semibold'
              }`}
            >
              Lemah &lt;-75 ({zoneCounts.weak})
            </button>
            <button
              type="button"
              onClick={() => setZoneFilter('mid')}
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                zoneFilter === 'mid'
                  ? 'bg-[#c97a12] text-white font-bold'
                  : 'bg-[#fef5e6] text-[#c97a12] hover:bg-[#fce9c8] font-semibold'
              }`}
            >
              Sedang -65..-75 ({zoneCounts.mid})
            </button>
            <button
              type="button"
              onClick={() => setZoneFilter('good')}
              className={`px-3.5 py-1.5 rounded-full transition-colors ${
                zoneFilter === 'good'
                  ? 'bg-[#0e9f77] text-white font-bold'
                  : 'bg-[#e6f7f1] text-[#0b805f] hover:bg-[#d1f0e6] font-semibold'
              }`}
            >
              Baik &ge;-65 ({zoneCounts.good})
            </button>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#8b95a7] absolute left-3.5 top-2.5" aria-hidden="true" />
            <input
              type="text"
              value={apSearch}
              onChange={(e) => setApSearch(e.target.value)}
              aria-label="Cari nama AP pada grafik kepadatan sinyal"
              placeholder="Cari nama AP..."
              className="w-full pl-9 pr-3.5 py-1.5 text-xs font-mono bg-[#f2f4f8] border border-[#e3e7f0] rounded-full text-[#11141c] placeholder:text-[#8b95a7] focus:bg-white focus:border-[#4a5568] focus:outline-none"
            />
          </div>
        </div>

        {/* Material You Rounded AP Cards List */}
        {filteredAps.length > 0 ? (
          <div className="max-h-72 overflow-y-auto p-2.5 rounded-[22px] bg-[#f2f4f8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {filteredAps.map((ap) => {
              const rssi = Math.round(ap.median_dbm!);
              const isWeak = rssi < -75;
              const isMid = rssi >= -75 && rssi < -65;
              return (
                <button
                  key={ap.id}
                  type="button"
                  onMouseEnter={() => setHoveredAp(ap)}
                  onMouseLeave={() => setHoveredAp((cur) => (cur?.id === ap.id ? null : cur))}
                  onFocus={() => setHoveredAp(ap)}
                  onClick={() => setHoveredAp(ap)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl text-left border transition-all ${
                    hoveredAp?.id === ap.id
                      ? 'bg-[#edf2fa] border-[#7c8ea9]'
                      : 'bg-white border-[#e6eaf2] hover:border-[#cfd7e8]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isWeak ? 'bg-[#d9385a]' : isMid ? 'bg-[#e39b2d]' : 'bg-[#0e9f77]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#11141c] truncate" title={ap.name}>
                        {ap.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#646d7e] tabular-nums">
                        {ap.clients} klien{ap.weak_pct != null ? ` · ${ap.weak_pct}% lemah` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`font-bold font-mono shrink-0 px-2.5 py-1 rounded-full text-[11px] tabular-nums ${
                      isWeak
                        ? 'bg-[#fdecef] text-[#c22548]'
                        : isMid
                        ? 'bg-[#fef5e6] text-[#c97a12]'
                        : 'bg-[#e6f7f1] text-[#0b805f]'
                    }`}
                  >
                    {rssi} dBm
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#646d7e] bg-[#f2f4f8] rounded-2xl">
            Tidak ada AP di filter ini.
          </div>
        )}

        {/* Rounded Tonal Density Verdict Banner */}
        <div
          className={`rounded-2xl px-4 py-3 text-xs ${
            d.density.need_improvement
              ? 'bg-[#fef5e6] text-[#8a5209]'
              : 'bg-[#e6f7f1] text-[#08634a]'
          }`}
        >
          <div className="flex items-center gap-2 font-extrabold text-sm">
            {d.density.need_improvement ? (
              <AlertTriangle className="w-4 h-4 text-[#c97a12]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#0e9f77]" aria-hidden="true" />
            )}
            <span>Kepadatan AP {d.density.need_improvement ? 'Perlu Evaluasi' : 'Sudah Optimal'}</span>
          </div>
          <div className="text-xs leading-relaxed mt-1 opacity-90">
            {d.density.need_improvement
              ? 'Ada AP di area sinyal lemah: pertimbangkan tambah/geser AP atau turunkan lebar channel.'
              : 'Tidak ada AP di area lemah: sebaran AP sudah memadai.'}{' '}
            <span className="font-mono">{d.density.detail}</span>
          </div>
        </div>

        {unmeasuredAps.length > 0 && (
          <div className="text-xs text-[#646d7e]">
            <button
              type="button"
              onClick={() => setShowNoData((v) => !v)}
              className="inline-flex items-center gap-1.5 font-semibold hover:text-[#11141c]"
            >
              <span>AP tanpa data RF ({unmeasuredAps.length})</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showNoData ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {showNoData && (
              <div className="mt-1.5 text-[11px] font-mono text-[#8b95a7] leading-relaxed">
                {unmeasuredAps.map((a) => a.name).join(', ')}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
