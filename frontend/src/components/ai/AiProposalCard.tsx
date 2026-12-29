import React, { useState } from 'react';
import {
  ShieldCheck,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  Lock,
  MinusCircle,
  Send,
  Ban,
} from 'lucide-react';
import {
  FleetAiActionExecuteResponse,
  FleetAiProposal,
  FleetAuditResponse,
} from '../../types';
import { api } from '../../api/client';
import { ConfirmModal } from '../ConfirmModal';

interface AiProposalCardProps {
  proposal: FleetAiProposal;
  onAuditUpdated: (audit: FleetAuditResponse) => void;
  onStatusChanged?: (proposalId: string, status: FleetAiProposal['status']) => void;
}

export const AiProposalCard: React.FC<AiProposalCardProps> = ({
  proposal,
  onAuditUpdated,
  onStatusChanged,
}) => {
  const [status, setStatus] = useState<FleetAiProposal['status']>(proposal.status || 'pending');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(proposal.device_ids || proposal.devices.map((d) => d.id))
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busyMode, setBusyMode] = useState<'idle' | 'dry' | 'push' | 'reject'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [execResp, setExecResp] = useState<FleetAiActionExecuteResponse | null>(
    proposal.last_result || null
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isLocked = status === 'executed' || status === 'rejected';
  const busy = busyMode !== 'idle';

  const toggleAp = (id: string) => {
    if (isLocked || busy) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const riskBadge =
    proposal.risk === 'high'
      ? { label: 'Risiko Tinggi', cls: 'bg-[#fdecef] text-[#c22548] border-[#f5c2cd]' }
      : proposal.risk === 'medium'
      ? { label: 'Risiko Sedang', cls: 'bg-[#fef5e6] text-[#b46808] border-[#f2d6a2]' }
      : { label: 'Risiko Rendah', cls: 'bg-[#e6f7f1] text-[#0b805f] border-[#bce8d8]' };

  const statusBadge =
    status === 'executed'
      ? { label: 'Selesai Di-Push', cls: 'bg-[#e6f7f1] text-[#0b805f]' }
      : status === 'partial'
      ? { label: 'Sebagian Berhasil', cls: 'bg-[#fef5e6] text-[#b46808]' }
      : status === 'failed'
      ? { label: 'Gagal', cls: 'bg-[#fdecef] text-[#c22548]' }
      : status === 'rejected'
      ? { label: 'Ditolak', cls: 'bg-[#eef1f6] text-[#646d7e]' }
      : { label: 'Menunggu Persetujuan', cls: 'bg-[#e8f2fe] text-[#2574db]' };

  const validateBeforeRun = (): boolean => {
    setError(null);
    if (selectedIds.size === 0) {
      setError('Pilih minimal 1 AP target terlebih dahulu.');
      return false;
    }
    if (proposal.requires_password_input && password.trim().length < 8) {
      setError('Password WPA2-PSK wajib diisi minimal 8 karakter.');
      return false;
    }
    if (proposal.optional_password_input && password.trim() && password.trim().length < 8) {
      setError('Jika mengisi password baru, minimal 8 karakter.');
      return false;
    }
    return true;
  };

  const runAction = async (dryRun: boolean) => {
    if (!validateBeforeRun()) return;
    setBusyMode(dryRun ? 'dry' : 'push');
    setError(null);
    try {
      const res = await api.executeFleetAiAction({
        proposal_id: proposal.proposal_id,
        approved: !dryRun,
        dry_run: dryRun,
        device_ids: Array.from(selectedIds),
        password: password.trim() || undefined,
      });
      setExecResp(res);
      if (!dryRun) {
        setStatus(res.status);
        onStatusChanged?.(proposal.proposal_id, res.status);
        if (res.audit && res.audit.scanned) {
          onAuditUpdated(res.audit);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Gagal menjalankan aksi');
    } finally {
      setBusyMode('idle');
    }
  };

  const handleReject = async () => {
    setBusyMode('reject');
    setError(null);
    try {
      await api.rejectFleetAiAction(proposal.proposal_id);
      setStatus('rejected');
      onStatusChanged?.(proposal.proposal_id, 'rejected');
    } catch (err: any) {
      setError(err?.message || 'Gagal menolak usulan');
    } finally {
      setBusyMode('idle');
    }
  };

  // Build readable parameter chips
  const paramChips: string[] = [];
  const p = proposal.params || {};
  if (p.target_ssid) paramChips.push(`SSID: ${p.target_ssid}`);
  if (p.new_ssid) paramChips.push(`SSID Baru: ${p.new_ssid}`);
  if (p.copy_password_from_ssid) paramChips.push(`Salin Sandi: ${p.copy_password_from_ssid}`);
  if (p.security_mode) paramChips.push(`Keamanan: ${p.security_mode === 'open' ? 'Open' : 'WPA2-PSK'}`);
  if (Array.isArray(p.bands) && p.bands.length) paramChips.push(`Band: ${p.bands.join(' & ')}`);
  if (p.vlan_mode === 'use-tag' && p.vlan_id) paramChips.push(`VLAN ${p.vlan_id}`);
  if (Array.isArray(p.interface_names) && p.interface_names.length) {
    paramChips.push(`Radio: ${p.interface_names.join(', ')}`);
  }
  if (Array.isArray(p.disable_services) && p.disable_services.length) {
    paramChips.push(`Matikan: ${p.disable_services.join(', ')}`);
  }
  if (p.disable_dns_remote) paramChips.push('Matikan DNS Remote');

  return (
    <div
      className={`rounded-2xl border p-3.5 space-y-3 text-xs transition-all ${
        status === 'rejected'
          ? 'bg-[#f7f8fb] border-[#e6eaf2] opacity-70'
          : status === 'executed'
          ? 'bg-[#f2fbf7] border-[#bce8d8]'
          : proposal.risk === 'high'
          ? 'bg-white border-[#f2c6d0] shadow-xs'
          : 'bg-white border-[#cfd7e8] shadow-xs'
      }`}
    >
      {/* Top Row: Action Label + Risk + Status */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#1b202c] text-white text-[10px] font-bold">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            {proposal.action_label}
          </span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${riskBadge.cls}`}>
            {riskBadge.label}
          </span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.cls}`}>
          {statusBadge.label}
        </span>
      </div>

      {/* Title & Summary */}
      <div>
        <div className="font-extrabold text-[#11141c] text-[13px]">{proposal.title}</div>
        <p className="text-[11.5px] text-[#475166] mt-0.5 leading-relaxed">{proposal.summary}</p>
      </div>

      {/* Parameter Pills */}
      {paramChips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {paramChips.map((chip, idx) => (
            <span
              key={idx}
              className="px-2.5 py-0.5 rounded-full bg-[#f2f4f8] border border-[#e3e7f0] font-mono text-[10.5px] font-semibold text-[#333c4d]"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      {/* Server-side password copy assurance */}
      {(proposal.action === 'sync_password_from_majority' || Boolean(p.copy_password_from_ssid)) && (
        <div className="px-3 py-2 rounded-xl bg-[#e6f7f1] text-[#08634a] text-[11px] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#0e9f77] shrink-0" aria-hidden="true" />
          <span>
            Password standar akan disalin aman langsung antar-router di server (tidak pernah dikirim ke AI atau browser).
          </span>
        </div>
      )}

      {/* Optional / Required Password Input */}
      {!isLocked && (proposal.requires_password_input || proposal.optional_password_input) && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold text-[#333c4d]">
              Password WPA2-PSK {proposal.requires_password_input ? '(Wajib)' : '(Opsional)'}
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#475166] hover:text-[#11141c] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
            </button>
          </div>
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password Wi-Fi baru (minimal 8 karakter)"
            className="w-full px-3.5 py-2 rounded-full bg-[#f4f6fa] border border-[#dfe4ef] font-mono text-xs text-[#11141c] focus:bg-white focus:border-[#4a5568] focus:outline-none"
          />
        </div>
      )}

      {/* Target AP Selector Chips */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-[#333c4d]">
            Target AP ({selectedIds.size}/{proposal.devices.length} dipilih)
          </span>
          {!isLocked && proposal.devices.length > 1 && (
            <div className="flex items-center gap-2 text-[10.5px] font-semibold">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set(proposal.devices.map((d) => d.id)))}
                className="text-[#2574db] hover:underline cursor-pointer"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-[#646d7e] hover:underline cursor-pointer"
              >
                Kosongkan
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#f7f8fb] border border-[#ebeff5]">
          {proposal.devices.map((d) => {
            const checked = selectedIds.has(d.id);
            return (
              <button
                key={d.id}
                type="button"
                disabled={isLocked || busy}
                onClick={() => toggleAp(d.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono border transition-colors ${
                  isLocked ? 'cursor-default' : 'cursor-pointer'
                } ${
                  checked
                    ? 'bg-[#edf2fa] border-[#96a7c2] text-[#11141c] font-bold'
                    : 'bg-white border-[#e3e7f0] text-[#8b95a7] line-through'
                }`}
                title={`${d.name} (${d.host})`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${checked ? 'bg-[#0e9f77]' : 'bg-[#c3cad9]'}`}
                />
                <span className="truncate max-w-[180px]">{d.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-[#fdecef] border border-[#f5c2cd] text-[#b91c41] text-[11px] font-medium flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Approval Action Buttons */}
      {!isLocked && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[#ebeff5]">
          <button
            type="button"
            disabled={busy}
            onClick={handleReject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f2f4f8] hover:bg-[#fdecef] text-[#475166] hover:text-[#c22548] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tolak</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={busy || selectedIds.size === 0}
              onClick={() => runAction(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#d7dfef] hover:bg-[#c8d2e6] text-[#11141c] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45"
            >
              {busyMode === 'dry' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Simulasi (Dry-Run)</span>
            </button>

            <button
              type="button"
              disabled={busy || selectedIds.size === 0}
              onClick={() => {
                if (validateBeforeRun()) setConfirmOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 ${
                proposal.risk === 'high'
                  ? 'bg-[#d9385a] hover:bg-[#b91c41] text-white'
                  : 'bg-[#0e9f77] hover:bg-[#0b805f] text-white'
              }`}
            >
              {busyMode === 'push' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Setujui &amp; Push ({selectedIds.size} AP)</span>
            </button>
          </div>
        </div>
      )}

      {/* Execution / Dry-Run Results */}
      {execResp && (
        <div className="rounded-xl bg-[#f7f8fb] border border-[#e6eaf2] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
            <span className="font-extrabold text-[#11141c]">{execResp.note}</span>
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span className="px-2 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                {execResp.summary.success} OK
              </span>
              {execResp.summary.skipped > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#eef1f6] text-[#646d7e] font-semibold">
                  {execResp.summary.skipped} lewati
                </span>
              )}
              {execResp.summary.failed > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#fdecef] text-[#c22548] font-bold">
                  {execResp.summary.failed} gagal
                </span>
              )}
            </div>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1.5 font-mono text-[10.5px]">
            {execResp.results.map((r) => (
              <div
                key={r.device_id}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-[#ebeff5] flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#11141c] truncate">
                    {r.device_name} <span className="font-normal text-[#8b95a7]">({r.host})</span>
                  </div>
                  <div className="text-[#475166]">{r.message}</div>
                  {r.actions.length > 0 && (
                    <div className="text-[10px] text-[#646d7e]">{r.actions.join(' · ')}</div>
                  )}
                </div>
                <span className="shrink-0 mt-0.5">
                  {r.status === 'ok' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0e9f77]" />
                  ) : r.status === 'skipped' ? (
                    <MinusCircle className="w-3.5 h-3.5 text-[#8b95a7]" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#d9385a]" />
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before Real RouterOS Push */}
      <ConfirmModal
        isOpen={confirmOpen}
        title={`Setujui & Push: ${proposal.title}?`}
        message={`Aksi "${proposal.action_label}" akan langsung diterapkan ke ${selectedIds.size} AP terpilih. Klien Wi-Fi yang sedang terhubung pada radio terkait mungkin perlu menyambung ulang sesaat. Lanjutkan?`}
        confirmText={`Ya, Push ke ${selectedIds.size} AP`}
        cancelText="Batal"
        type={proposal.risk === 'high' ? 'danger' : 'warning'}
        onConfirm={() => {
          setConfirmOpen(false);
          runAction(false);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
