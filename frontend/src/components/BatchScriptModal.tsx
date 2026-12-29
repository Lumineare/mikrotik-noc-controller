import React, { useState } from 'react';
import {
  X,
  Terminal,
  Play,
  CheckCircle2,
  AlertTriangle,
  Server,
  ShieldAlert,
  Clock,
  Layers,
  CheckSquare,
} from 'lucide-react';
import { Device, FleetDevice, BatchProgressItem } from '../types';
import { api } from '../api/client';

interface BatchScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  devices: (Device | FleetDevice)[];
  initialSelectedIds?: string[];
}

export const BatchScriptModal: React.FC<BatchScriptModalProps> = ({
  isOpen,
  onClose,
  devices,
  initialSelectedIds,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      return new Set(initialSelectedIds);
    }
    return new Set(devices.map((d) => d.id));
  });

  const [action, setAction] = useState<'script' | 'dns' | 'ntp' | 'password'>('script');
  const [scriptText, setScriptText] = useState(':log info "Testing batch execution from Wi-Fi RSAM"');
  const [dnsServers, setDnsServers] = useState('192.168.88.1, 1.1.1.1');
  const [ntpServers, setNtpServers] = useState('192.168.88.1, id.pool.ntp.org');
  const [newPassword, setNewPassword] = useState('');

  const [confirmed, setConfirmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Map<string, BatchProgressItem>>(new Map());
  const [completedCount, setCompletedCount] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectAll = () => {
    setSelectedIds(new Set(devices.map((d) => d.id)));
  };

  const handleClearAll = () => {
    setSelectedIds(new Set());
  };

  const handleToggleDevice = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRunBatch = async () => {
    setErrorBanner(null);
    if (selectedIds.size === 0) {
      setErrorBanner('Pilih minimal 1 router target perangkat untuk dieksekusi.');
      return;
    }
    if (!confirmed) {
      setErrorBanner('Silakan centang konfirmasi keamanan sebelum menjalankan batch execution.');
      return;
    }

    setRunning(true);
    setCompletedCount(0);

    // Initialize map
    const initialMap = new Map<string, BatchProgressItem>();
    selectedIds.forEach((id) => {
      const dev = devices.find((d) => d.id === id);
      initialMap.set(id, {
        device_id: id,
        name: dev?.name || id,
        host: dev?.host || '',
        status: 'pending',
      });
    });
    setProgress(new Map(initialMap));

    try {
      const payload: any = {
        devices: Array.from(selectedIds),
        action,
      };

      if (action === 'script') {
        payload.script = scriptText;
      } else if (action === 'dns') {
        payload.dns = dnsServers.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (action === 'ntp') {
        payload.ntp = ntpServers.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (action === 'password') {
        if (!newPassword) {
          setErrorBanner('Password baru tidak boleh kosong.');
          setRunning(false);
          return;
        }
        payload.new_pass = newPassword;
      }

      await api.executeBatch(payload, (item) => {
        setProgress((prev) => {
          const next = new Map(prev);
          next.set(item.device_id, item);
          return next;
        });
        setCompletedCount((prev) => prev + 1);
      });
    } catch (err: any) {
      setErrorBanner(`Gagal menjalankan batch: ${err.message}`);
    } finally {
      setRunning(false);
    }
  };

  const progressArray = Array.from(progress.values());
  const percentComplete =
    selectedIds.size > 0 ? Math.round((completedCount / selectedIds.size) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 glass-backdrop"
      onClick={() => !running && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Skrip RouterOS Massal"
        className="w-full max-w-4xl max-h-[92vh] rounded-[28px] bg-[#f2f4f8] border border-[#dfe4ef] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#e6eaf2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#11141c] tracking-tight truncate">
                Skrip Massal
              </h2>
              <p className="text-xs text-[#646d7e] truncate mt-0.5">
                Jalankan perintah RouterOS, ubah DNS/NTP, atau ganti sandi serentak ke banyak AP.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={running}
            aria-label="Tutup modal Batch Script"
            className="w-9 h-9 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#475166] hover:text-[#11141c] flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5 text-xs">
          {/* Error Banner */}
          {errorBanner && (
            <div className="p-3.5 rounded-2xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-xs font-medium flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                aria-label="Tutup peringatan"
                className="w-7 h-7 rounded-full hover:bg-[#fad8df] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Target Router Selection Card */}
          <div className="my-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#eef1f6] text-[#3b4459] flex items-center justify-center shrink-0">
                  <Server className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-[#11141c]">Target Router</div>
                  <div className="text-[11px] font-mono text-[#646d7e]">
                    <strong className="text-[#2574db]">{selectedIds.size}</strong> dari {devices.length} perangkat dipilih
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  disabled={running}
                  className="px-3.5 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Pilih Semua ({devices.length})
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  disabled={running}
                  className="px-3.5 py-1.5 rounded-full text-[#646d7e] hover:bg-[#f2f4f8] hover:text-[#11141c] text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            {/* Target Pills */}
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2.5 bg-[#f2f4f8] rounded-2xl border border-[#e6eaf2]">
              {devices.map((d) => {
                const isChecked = selectedIds.has(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={running}
                    onClick={() => handleToggleDevice(d.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-mono transition-colors cursor-pointer disabled:opacity-60 ${
                      isChecked
                        ? 'bg-[#d7dfef] text-[#11141c] font-bold border border-[#bec9df]'
                        : 'bg-white text-[#646d7e] border border-[#e3e7f0] hover:border-[#cfd7e8] hover:text-[#11141c]'
                    }`}
                  >
                    {d.name} <span className="opacity-65">({d.host})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Tabs + Inputs Card */}
          <div className="my-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-1.5 flex-wrap bg-[#f2f4f8] p-1 rounded-full border border-[#e6eaf2] w-fit max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setAction('script')}
                disabled={running}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  action === 'script'
                    ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                Custom Script
              </button>
              <button
                type="button"
                onClick={() => setAction('dns')}
                disabled={running}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  action === 'dns'
                    ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                Update DNS
              </button>
              <button
                type="button"
                onClick={() => setAction('ntp')}
                disabled={running}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  action === 'ntp'
                    ? 'bg-[#d7dfef] text-[#11141c] font-bold'
                    : 'text-[#646d7e] hover:text-[#11141c]'
                }`}
              >
                Update NTP
              </button>
              <button
                type="button"
                onClick={() => setAction('password')}
                disabled={running}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  action === 'password'
                    ? 'bg-[#fdecef] text-[#c22548] font-bold'
                    : 'text-[#646d7e] hover:text-[#c22548]'
                }`}
              >
                Rotasi Password Admin
              </button>
            </div>

            {action === 'script' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#333c4d]">Isi Script RouterOS (CLI)</label>
                  <span className="text-[11px] text-[#646d7e]">
                    Inject sementara ke <code className="font-mono text-[#333c4d]">/system/script</code> lalu dihapus otomatis
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={scriptText}
                  onChange={(e) => setScriptText(e.target.value)}
                  disabled={running}
                  placeholder=":log info 'Executing batch commands...'"
                  className="w-full bg-[#f4f6fa] border border-[#dfe4ef] rounded-2xl p-3.5 text-xs font-mono text-[#11141c] focus:bg-white focus:outline-none focus:border-[#4a5568]"
                />
              </div>
            )}

            {action === 'dns' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#333c4d] block">
                  Server DNS (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={dnsServers}
                  onChange={(e) => setDnsServers(e.target.value)}
                  disabled={running}
                  className="w-full bg-[#f4f6fa] border border-[#dfe4ef] rounded-full px-4 py-2.5 text-xs font-mono text-[#11141c] focus:bg-white focus:outline-none focus:border-[#4a5568]"
                />
              </div>
            )}

            {action === 'ntp' && (
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#333c4d] block">
                  Server NTP (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={ntpServers}
                  onChange={(e) => setNtpServers(e.target.value)}
                  disabled={running}
                  className="w-full bg-[#f4f6fa] border border-[#dfe4ef] rounded-full px-4 py-2.5 text-xs font-mono text-[#11141c] focus:bg-white focus:outline-none focus:border-[#4a5568]"
                />
              </div>
            )}

            {action === 'password' && (
              <div className="p-4 bg-[#fdecef] border border-[#f5c2cd] rounded-2xl space-y-2.5">
                <div className="flex items-center gap-2 text-[#b91c41] font-extrabold text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Perhatian: Rotasi Password User &apos;admin&apos; Serentak</span>
                </div>
                <p className="text-[11px] text-[#8c1d38] leading-relaxed">
                  Backend memperbarui password user <code className="font-mono font-bold">admin</code> pada seluruh router terpilih via socket user <code className="font-mono font-bold">API</code>, menguji login baru, lalu otomatis menyinkronkan ke <code className="font-mono font-bold">devices.json</code>.
                </p>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={running}
                  placeholder="Masukkan Password Baru User Admin..."
                  className="w-full bg-white border border-[#f0b4c2] rounded-full px-4 py-2.5 text-xs font-mono text-[#11141c] focus:outline-none focus:border-[#d9385a]"
                />
              </div>
            )}
          </div>

          {/* Live Execution Progress & Stream List Cards */}
          {progressArray.length > 0 && (
            <div className="my-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#11141c]">Progress Eksekusi Perangkat</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#e8f2fe] text-[#2574db] font-mono font-bold tabular-nums">
                  {completedCount} / {selectedIds.size} ({percentComplete}%)
                </span>
              </div>

              {/* Segmented Pill Progress Bar */}
              <div className="flex items-center gap-1.5 h-2.5">
                <div
                  className="h-full rounded-full bg-[#2e3748] transition-all duration-300"
                  style={{ width: `${Math.max(percentComplete > 0 ? 6 : 0, percentComplete)}%` }}
                />
                {percentComplete < 100 && <div className="flex-1 h-full rounded-full bg-[#d7dfef]" />}
              </div>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
                {progressArray.map((p) => {
                  const isOk = p.status === 'ok';
                  const isFailed = p.status === 'failed';
                  const isPending = p.status === 'pending';

                  return (
                    <div
                      key={p.device_id}
                      className="rounded-2xl px-3.5 py-2.5 bg-[#f6f8fc] border border-[#ebeff5] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            isOk
                              ? 'bg-[#e6f7f1] text-[#0e9f77]'
                              : isFailed
                              ? 'bg-[#fdecef] text-[#d9385a]'
                              : 'bg-[#eef1f6] text-[#646d7e]'
                          }`}
                        >
                          {isOk ? (
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          ) : isFailed ? (
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Clock className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[#11141c] truncate">{p.name}</div>
                          <div className="text-[11px] font-mono text-[#646d7e]">{p.host}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 min-w-0 max-w-full sm:max-w-[55%] ml-auto">
                        {(p.output || p.error) && (
                          <span
                            className={`text-[11px] font-mono truncate ${
                              p.output ? 'text-[#0b805f]' : 'text-[#c22548]'
                            }`}
                            title={p.output || p.error}
                          >
                            {p.output || p.error}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                            isOk
                              ? 'bg-[#e6f7f1] text-[#0b805f]'
                              : isFailed
                              ? 'bg-[#fdecef] text-[#c22548]'
                              : 'bg-[#eef1f6] text-[#646d7e]'
                          }`}
                        >
                          {isOk ? 'Sukses' : isFailed ? 'Gagal' : 'Menunggu'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Safety Confirmation + Primary Pill CTA */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-[#e6eaf2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <label className="flex items-center gap-2.5 cursor-pointer text-[#333c4d] text-xs font-medium select-none">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={running}
              className="w-4 h-4 rounded accent-[#2e3748] shrink-0"
            />
            <span>
              Konfirmasi eksekusi serentak ke <b>{selectedIds.size} router</b>
            </span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={running}
              className="px-4 py-2 rounded-full bg-[#f2f4f8] hover:bg-[#e6eaf2] text-[#333c4d] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleRunBatch}
              disabled={running || !confirmed || selectedIds.size === 0}
              className="my-pill-dark flex items-center gap-2 px-5 py-2 text-xs cursor-pointer disabled:opacity-40"
            >
              <Play className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>
                {running ? `Menjalankan (${completedCount}/${selectedIds.size})...` : 'Jalankan Batch'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
