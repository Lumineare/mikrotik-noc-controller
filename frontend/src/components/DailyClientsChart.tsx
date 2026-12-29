import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, TrendingUp } from 'lucide-react';
import { api } from '../api/client';
import { DailyClientPoint, DailyClientsAverageResponse } from '../types';

type TimeRangeDays = 7 | 14 | 30 | 365;
type SeriesMode = 'avg' | 'peak' | 'band';

const TIME_RANGES: Array<{ days: TimeRangeDays; label: string }> = [
  { days: 7, label: '7H' },
  { days: 14, label: '14H' },
  { days: 30, label: '30H' },
  { days: 365, label: 'Semua' },
];

const SERIES_MODES: Array<{ id: SeriesMode; label: string }> = [
  { id: 'avg', label: 'Rata-rata' },
  { id: 'peak', label: '+ Puncak' },
  { id: 'band', label: '2.4 vs 5 GHz' },
];

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function parseLocalDate(dayStr: string): Date {
  const [y, m, d] = dayStr.split('-').map((v) => parseInt(v, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function formatShortDay(dayStr: string): string {
  const dt = parseLocalDate(dayStr);
  return `${dt.getDate()} ${MONTH_SHORT_ID[dt.getMonth()]}`;
}

function formatFullDay(dayStr: string): string {
  const dt = parseLocalDate(dayStr);
  return `${DAY_SHORT_ID[dt.getDay()]}, ${dt.getDate()} ${MONTH_SHORT_ID[dt.getMonth()]} ${dt.getFullYear()}`;
}

function formatNum(value: number, decimals = 1): string {
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 10;
  const padded = rawMax * 1.15;
  const mag = Math.pow(10, Math.floor(Math.log10(padded)));
  const norm = padded / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 2.5) return 2.5 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

function buildPolyline(points: Array<{ x: number; y: number }>): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function buildAreaPath(points: Array<{ x: number; y: number }>, baseY: number): string {
  if (points.length === 0) return '';
  const head = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const first = points[0];
  return `${head} L${last.x.toFixed(1)},${baseY.toFixed(1)} L${first.x.toFixed(1)},${baseY.toFixed(1)} Z`;
}

export const DailyClientsChart: React.FC = () => {
  const [rangeDays, setRangeDays] = useState<TimeRangeDays>(14);
  const [seriesMode, setSeriesMode] = useState<SeriesMode>('avg');
  const [data, setData] = useState<DailyClientsAverageResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const loadData = useCallback(async (days: TimeRangeDays, force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await api.getDailyClientsAverage(days, force);
      setData(res);
      setSelectedDayKey((prev) => {
        if (prev && res.series.some((s) => s.day === prev)) return prev;
        return res.series.length > 0 ? res.series[res.series.length - 1].day : null;
      });
    } catch (err: any) {
      setError(err?.message || 'Gagal memuat rata-rata klien harian dari server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(rangeDays, false);
  }, [rangeDays, loadData]);

  const series: DailyClientPoint[] = data?.series || [];

  const activeIndex = useMemo(() => {
    if (series.length === 0) return -1;
    if (selectedDayKey) {
      const idx = series.findIndex((p) => p.day === selectedDayKey);
      if (idx >= 0) return idx;
    }
    return series.length - 1;
  }, [series, selectedDayKey]);

  const activePoint = activeIndex >= 0 ? series[activeIndex] : null;

  const handleChartKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (series.length === 0) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = Math.max(0, activeIndex - 1);
      setSelectedDayKey(series[next].day);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = Math.min(series.length - 1, activeIndex + 1);
      setSelectedDayKey(series[next].day);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelectedDayKey(series[0].day);
    } else if (e.key === 'End') {
      e.preventDefault();
      setSelectedDayKey(series[series.length - 1].day);
    }
  };

  // Chart geometry constants (compact aspect ratio, responsive via SVG viewBox)
  const vbWidth = 880;
  const vbHeight = 152;
  const padLeft = 38;
  const padRight = 14;
  const padTop = 12;
  const padBottom = 26;
  const plotW = vbWidth - padLeft - padRight;
  const plotH = vbHeight - padTop - padBottom;
  const baseY = padTop + plotH;

  const chartCalc = useMemo(() => {
    if (series.length === 0) {
      return {
        maxY: 100,
        ticks: [0, 33, 67, 100],
        xAt: (_i: number) => padLeft + plotW / 2,
        yAt: (_v: number) => baseY,
        avgPts: [] as Array<{ x: number; y: number }>,
        peakPts: [] as Array<{ x: number; y: number }>,
        band2gPts: [] as Array<{ x: number; y: number }>,
        band5gPts: [] as Array<{ x: number; y: number }>,
        xLabelIndices: [] as number[],
      };
    }

    let rawMax = 0;
    for (const row of series) {
      if (seriesMode === 'peak') {
        rawMax = Math.max(rawMax, row.max_clients, row.avg_clients);
      } else if (seriesMode === 'band') {
        rawMax = Math.max(rawMax, row.avg_2g, row.avg_5g);
      } else {
        rawMax = Math.max(rawMax, row.avg_clients);
      }
    }
    if (seriesMode === 'avg' && data?.summary.overall_avg_clients) {
      rawMax = Math.max(rawMax, data.summary.overall_avg_clients);
    }

    const maxY = computeNiceMax(rawMax);
    const ticks = [0, 1 / 3, 2 / 3, 1].map((f) => Math.round(maxY * f));

    const xAt = (i: number) => {
      if (series.length === 1) return padLeft + plotW / 2;
      return padLeft + (i / (series.length - 1)) * plotW;
    };
    const yAt = (v: number) => baseY - (Math.max(0, v) / maxY) * plotH;

    const avgPts = series.map((r, i) => ({ x: xAt(i), y: yAt(r.avg_clients) }));
    const peakPts = series.map((r, i) => ({ x: xAt(i), y: yAt(r.max_clients) }));
    const band2gPts = series.map((r, i) => ({ x: xAt(i), y: yAt(r.avg_2g) }));
    const band5gPts = series.map((r, i) => ({ x: xAt(i), y: yAt(r.avg_5g) }));

    const maxLabels = 8;
    const step = Math.max(1, Math.ceil((series.length - 1) / (maxLabels - 1)));
    const xLabelIndices: number[] = [];
    for (let i = 0; i < series.length; i += step) {
      xLabelIndices.push(i);
    }
    if (xLabelIndices[xLabelIndices.length - 1] !== series.length - 1) {
      const lastPrev = xLabelIndices[xLabelIndices.length - 1];
      if (series.length - 1 - lastPrev < step * 0.55 && xLabelIndices.length > 1) {
        xLabelIndices[xLabelIndices.length - 1] = series.length - 1;
      } else {
        xLabelIndices.push(series.length - 1);
      }
    }

    return { maxY, ticks, xAt, yAt, avgPts, peakPts, band2gPts, band5gPts, xLabelIndices };
  }, [series, seriesMode, data?.summary.overall_avg_clients]);

  const summary = data?.summary;
  const hitColWidth = series.length > 1 ? plotW / (series.length - 1) : plotW;

  return (
    <section
      aria-labelledby="daily-clients-chart-title"
      className="my-card p-3.5 sm:p-4 space-y-3"
    >
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#eef1f6] text-[#11141c] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="daily-clients-chart-title"
              className="text-sm font-extrabold text-[#11141c] tracking-tight"
            >
              Rata-Rata Klien Terhubung Harian
            </h2>
            <p className="text-[11px] text-[#475166] leading-snug">
              Rata-rata perangkat aktif serentak per hari di seluruh AP (sampling 5 menit)
              {data ? ` · ${data.days_available} hari tersimpan` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Timeframe Switcher */}
          <div
            role="group"
            aria-label="Rentang waktu grafik"
            className="inline-flex items-center rounded-xl bg-[#f2f4f8] p-1 gap-1 border border-[#e6eaf2]"
          >
            {TIME_RANGES.map((opt) => {
              const active = rangeDays === opt.days;
              return (
                <button
                  key={opt.days}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRangeDays(opt.days)}
                  className={`min-h-[40px] sm:min-h-[30px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#2e3748] text-white'
                      : 'text-[#475166] hover:text-[#11141c] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Series Mode Switcher */}
          <div
            role="group"
            aria-label="Mode tampilan garis"
            className="inline-flex items-center rounded-xl bg-[#f2f4f8] p-1 gap-1 border border-[#e6eaf2]"
          >
            {SERIES_MODES.map((mode) => {
              const active = seriesMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeriesMode(mode.id)}
                  className={`min-h-[40px] sm:min-h-[30px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#2e3748] text-white'
                      : 'text-[#475166] hover:text-[#11141c] hover:bg-white'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => loadData(rangeDays, true)}
            disabled={loading || refreshing}
            aria-label="Muat ulang rata-rata klien harian"
            title="Muat ulang data grafik"
            className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl border border-[#d6dce8] bg-white hover:bg-[#f6f8fc] text-[#11141c] flex items-center justify-center transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && !data && (
        <div
          role="status"
          aria-live="polite"
          className="min-h-[150px] rounded-2xl bg-[#f6f8fc] border border-[#e6eaf2] flex flex-col items-center justify-center gap-2 p-4 text-center"
        >
          <RefreshCw className="w-5 h-5 text-[#475166] animate-spin" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#11141c]">
            Memuat data rata-rata klien harian dari riwayat AP...
          </p>
          <p className="text-xs text-[#475166]">
            Menghitung agregasi 5 menit dari basis data pemantauan.
          </p>
        </div>
      )}

      {/* Error State */}
      {!loading && error && !data && (
        <div
          role="alert"
          className="min-h-[150px] rounded-2xl bg-[#fff5f7] border border-[#e79aad] flex flex-col items-center justify-center gap-2.5 p-4 text-center"
        >
          <AlertCircle className="w-5 h-5 text-[#be123c]" aria-hidden="true" />
          <div className="space-y-1 max-w-md">
            <p className="text-sm font-bold text-[#11141c]">
              Grafik rata-rata klien harian belum bisa dimuat
            </p>
            <p className="text-xs text-[#475166]">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => loadData(rangeDays, true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#2e3748] text-white text-xs font-semibold hover:bg-[#1e2633] transition-colors"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && data && series.length === 0 && (
        <div className="min-h-[150px] rounded-2xl bg-[#f6f8fc] border border-[#e6eaf2] flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <TrendingUp className="w-6 h-6 text-[#5a657a]" aria-hidden="true" />
          <div className="space-y-1 max-w-md">
            <p className="text-sm font-bold text-[#11141c]">
              Belum ada riwayat koneksi klien harian
            </p>
            <p className="text-xs text-[#475166]">
              Biarkan kolektor berjalan beberapa menit agar sampel klien dari setiap AP mulai tercatat, lalu muat ulang grafik ini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadData(rangeDays, true)}
            className="min-h-[44px] px-4 rounded-xl bg-[#2e3748] text-white text-xs font-semibold hover:bg-[#1e2633] transition-colors"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Ready State */}
      {data && series.length > 0 && summary && (
        <>
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#fff5f7] border border-[#e79aad] px-3.5 py-2 text-xs text-[#11141c] flex items-center justify-between gap-2 flex-wrap"
            >
              <span>Gagal menyegarkan data terbaru: {error}</span>
              <button
                type="button"
                onClick={() => loadData(rangeDays, true)}
                className="font-semibold underline text-[#1d4ed8]"
              >
                Coba lagi
              </button>
            </div>
          )}

          {/* 3 Summary Metrics from Real SQLite Data */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#f6f8fc] border border-[#e6eaf2] px-3 py-2">
              <div className="text-[11px] font-medium text-[#475166]">Rata-rata periode</div>
              <div className="text-base sm:text-lg font-extrabold text-[#11141c] tabular-nums leading-tight mt-0.5">
                {formatNum(summary.overall_avg_clients)}{' '}
                <span className="text-[11px] font-semibold text-[#5a657a]">klien/hari</span>
              </div>
              <div className="text-[11px] text-[#5a657a]">
                Dari {summary.total_days} hari tercatat
              </div>
            </div>

            <div className="rounded-xl bg-[#f6f8fc] border border-[#e6eaf2] px-3 py-2">
              <div className="text-[11px] font-medium text-[#475166]">Hari tertinggi</div>
              <div className="text-base sm:text-lg font-extrabold text-[#11141c] tabular-nums leading-tight mt-0.5">
                {summary.peak_day ? formatNum(summary.peak_day.avg_clients) : '-'}
              </div>
              <div className="text-[11px] text-[#5a657a] truncate">
                {summary.peak_day
                  ? `${formatShortDay(summary.peak_day.day)} · puncak ${summary.peak_day.max_clients} klien`
                  : '-'}
              </div>
            </div>

            <div className="rounded-xl bg-[#f6f8fc] border border-[#e6eaf2] px-3 py-2">
              <div className="text-[11px] font-medium text-[#475166]">Hari terendah</div>
              <div className="text-base sm:text-lg font-extrabold text-[#11141c] tabular-nums leading-tight mt-0.5">
                {summary.lowest_day ? formatNum(summary.lowest_day.avg_clients) : '-'}
              </div>
              <div className="text-[11px] text-[#5a657a] truncate">
                {summary.lowest_day
                  ? `${formatShortDay(summary.lowest_day.day)} · min ${summary.lowest_day.min_clients} klien`
                  : '-'}
              </div>
            </div>
          </div>

          {/* Inline Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475166]">
            <div className="flex flex-wrap items-center gap-4">
              {seriesMode === 'avg' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium text-[#11141c]">
                    <span className="w-4 h-0.5 rounded-full bg-[#1d4ed8]" aria-hidden="true" />
                    Rata-rata klien serentak
                  </span>
                  <span className="inline-flex items-center gap-2 text-[#475166]">
                    <span
                      className="w-4 border-t-2 border-dashed border-[#5a657a]"
                      aria-hidden="true"
                    />
                    Rata-rata periode ({formatNum(summary.overall_avg_clients)})
                  </span>
                </>
              )}
              {seriesMode === 'peak' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium text-[#11141c]">
                    <span className="w-4 h-0.5 rounded-full bg-[#1d4ed8]" aria-hidden="true" />
                    Rata-rata harian
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium text-[#11141c]">
                    <span
                      className="w-4 border-t-2 border-dashed border-[#b45309]"
                      aria-hidden="true"
                    />
                    Puncak serentak (max)
                  </span>
                </>
              )}
              {seriesMode === 'band' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium text-[#11141c]">
                    <span className="w-4 h-0.5 rounded-full bg-[#475569]" aria-hidden="true" />
                    2.4 GHz (rata-rata)
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium text-[#11141c]">
                    <span className="w-4 h-0.5 rounded-full bg-[#0f766e]" aria-hidden="true" />
                    5 GHz (rata-rata)
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] text-[#5a657a]">
              Klik titik atau gunakan panah kiri/kanan untuk detail harian
            </span>
          </div>

          {/* Interactive SVG Line Chart */}
          <div
            tabIndex={0}
            onKeyDown={handleChartKeyDown}
            role="region"
            aria-label="Diagram garis rata-rata klien harian. Gunakan tombol panah kiri dan kanan untuk berpindah hari."
            className="w-full overflow-x-auto rounded-xl border border-[#e6eaf2] bg-white p-1.5 sm:p-2 focus-visible:outline-2 focus-visible:outline-[#1d4ed8]"
          >
            <svg
              viewBox={`0 0 ${vbWidth} ${vbHeight}`}
              className="w-full min-w-[460px] sm:min-w-0 h-auto block select-none"
              role="img"
              aria-label={`Grafik garis ${series.length} hari rata-rata klien terhubung dari ${formatShortDay(series[0].day)} sampai ${formatShortDay(series[series.length - 1].day)}`}
            >
              <defs>
                <linearGradient id="dailyClientsAvgFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-Axis Labels */}
              {chartCalc.ticks.map((tickVal) => {
                const y = chartCalc.yAt(tickVal);
                return (
                  <g key={tickVal}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={vbWidth - padRight}
                      y2={y}
                      stroke={tickVal === 0 ? '#cbd5e1' : '#e6eaf2'}
                      strokeWidth={1}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#475166"
                      fontSize={11}
                      fontFamily="Inter, sans-serif"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Overall Period Average Reference Line (avg mode) */}
              {seriesMode === 'avg' && (
                <line
                  x1={padLeft}
                  y1={chartCalc.yAt(summary.overall_avg_clients)}
                  x2={vbWidth - padRight}
                  y2={chartCalc.yAt(summary.overall_avg_clients)}
                  stroke="#5a657a"
                  strokeWidth={1.5}
                  strokeDasharray="5 5"
                />
              )}

              {/* Active Vertical Guide Line */}
              {activeIndex >= 0 && (
                <line
                  x1={chartCalc.xAt(activeIndex)}
                  y1={padTop}
                  x2={chartCalc.xAt(activeIndex)}
                  y2={baseY}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}

              {/* Data Series */}
              {seriesMode === 'avg' && (
                <>
                  {chartCalc.avgPts.length > 1 && (
                    <path
                      d={buildAreaPath(chartCalc.avgPts, baseY)}
                      fill="url(#dailyClientsAvgFill)"
                    />
                  )}
                  <polyline
                    points={buildPolyline(chartCalc.avgPts)}
                    fill="none"
                    stroke="#1d4ed8"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {chartCalc.avgPts.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <circle
                        key={series[idx].day}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.5 : series.length <= 16 ? 2.8 : 1.8}
                        fill={isActive ? '#1d4ed8' : '#ffffff'}
                        stroke="#1d4ed8"
                        strokeWidth={isActive ? 2 : 1.8}
                      />
                    );
                  })}
                </>
              )}

              {seriesMode === 'peak' && (
                <>
                  <polyline
                    points={buildPolyline(chartCalc.peakPts)}
                    fill="none"
                    stroke="#b45309"
                    strokeWidth={1.8}
                    strokeDasharray="6 4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <polyline
                    points={buildPolyline(chartCalc.avgPts)}
                    fill="none"
                    stroke="#1d4ed8"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {chartCalc.peakPts.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    if (!isActive && series.length > 16) return null;
                    return (
                      <circle
                        key={`p-${series[idx].day}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4 : 2.5}
                        fill={isActive ? '#b45309' : '#ffffff'}
                        stroke="#b45309"
                        strokeWidth={1.8}
                      />
                    );
                  })}
                  {chartCalc.avgPts.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    if (!isActive && series.length > 16) return null;
                    return (
                      <circle
                        key={`a-${series[idx].day}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.5 : 2.8}
                        fill={isActive ? '#1d4ed8' : '#ffffff'}
                        stroke="#1d4ed8"
                        strokeWidth={1.8}
                      />
                    );
                  })}
                </>
              )}

              {seriesMode === 'band' && (
                <>
                  <polyline
                    points={buildPolyline(chartCalc.band2gPts)}
                    fill="none"
                    stroke="#475569"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <polyline
                    points={buildPolyline(chartCalc.band5gPts)}
                    fill="none"
                    stroke="#0f766e"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {chartCalc.band2gPts.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    if (!isActive && series.length > 16) return null;
                    return (
                      <circle
                        key={`2g-${series[idx].day}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.2 : 2.5}
                        fill={isActive ? '#475569' : '#ffffff'}
                        stroke="#475569"
                        strokeWidth={1.8}
                      />
                    );
                  })}
                  {chartCalc.band5gPts.map((pt, idx) => {
                    const isActive = idx === activeIndex;
                    if (!isActive && series.length > 16) return null;
                    return (
                      <circle
                        key={`5g-${series[idx].day}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 4.2 : 2.5}
                        fill={isActive ? '#0f766e' : '#ffffff'}
                        stroke="#0f766e"
                        strokeWidth={1.8}
                      />
                    );
                  })}
                </>
              )}

              {/* X-Axis Date Labels */}
              {chartCalc.xLabelIndices.map((idx) => (
                <text
                  key={`xl-${series[idx].day}`}
                  x={chartCalc.xAt(idx)}
                  y={vbHeight - 12}
                  textAnchor="middle"
                  fill={idx === activeIndex ? '#11141c' : '#475166'}
                  fontWeight={idx === activeIndex ? 700 : 500}
                  fontSize={11}
                  fontFamily="Inter, sans-serif"
                >
                  {formatShortDay(series[idx].day)}
                </text>
              ))}

              {/* Full-Height Interactive Hit Columns (Mouse + Touch) */}
              {series.map((row, idx) => {
                const cx = chartCalc.xAt(idx);
                const xStart = idx === 0 ? padLeft : cx - hitColWidth / 2;
                const width =
                  series.length === 1
                    ? plotW
                    : idx === 0 || idx === series.length - 1
                    ? hitColWidth / 2
                    : hitColWidth;
                return (
                  <rect
                    key={`hit-${row.day}`}
                    x={Math.max(padLeft, xStart)}
                    y={padTop}
                    width={Math.max(4, width)}
                    height={plotH}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedDayKey(row.day)}
                    onMouseEnter={() => setSelectedDayKey(row.day)}
                  >
                    <title>
                      {`${formatFullDay(row.day)}: rata-rata ${formatNum(row.avg_clients)} klien (min ${row.min_clients}, puncak ${row.max_clients})`}
                    </title>
                  </rect>
                );
              })}
            </svg>
          </div>

          {/* Selected Day Detail Readout Strip */}
          {activePoint && (
            <div
              aria-live="polite"
              className="rounded-xl bg-[#f6f8fc] border border-[#e6eaf2] px-3 py-2 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#11141c]">
                  {formatFullDay(activePoint.day)}
                </span>
                {activePoint.is_today && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#d7dfef] text-[#11141c]">
                    Hari berjalan
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11.5px] text-[#475166] tabular-nums">
                <span>
                  Rata-rata:{' '}
                  <strong className="text-[#11141c] font-bold">
                    {formatNum(activePoint.avg_clients)}
                  </strong>
                </span>
                <span>
                  Min / Puncak:{' '}
                  <strong className="text-[#11141c] font-bold">
                    {activePoint.min_clients} / {activePoint.max_clients}
                  </strong>
                </span>
                <span>
                  2.4 GHz:{' '}
                  <strong className="text-[#11141c] font-bold">
                    {formatNum(activePoint.avg_2g)}
                  </strong>
                </span>
                <span>
                  5 GHz:{' '}
                  <strong className="text-[#0f766e] font-bold">
                    {formatNum(activePoint.avg_5g)}
                  </strong>
                </span>
                <span>
                  Perangkat unik:{' '}
                  <strong className="text-[#11141c] font-bold">
                    {activePoint.unique_macs.toLocaleString('id-ID')}
                  </strong>
                </span>
                <span>
                  Sampel:{' '}
                  <strong className="text-[#11141c] font-bold">{activePoint.samples}</strong>
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
