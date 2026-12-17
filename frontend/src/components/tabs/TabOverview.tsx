import React from 'react';
import { Server, Cpu, Database } from 'lucide-react';
import { SystemInfo } from '../../types';

interface TabOverviewProps {
  system: SystemInfo;
  deviceId?: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || isNaN(bytes)) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let val = bytes;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(1)} ${units[i]}`;
}

export const TabOverview: React.FC<TabOverviewProps> = ({ system }) => {
  const totalMem = system.total_memory || (system.memory_total_mb ? system.memory_total_mb * 1024 * 1024 : 0);
  const freeMem = system.free_memory || (system.memory_free_mb ? system.memory_free_mb * 1024 * 1024 : 0);
  const ramUsed = Math.max(0, totalMem - freeMem);
  const ramPercent = system.memory_used_pct ?? (totalMem > 0 ? Math.round((ramUsed / totalMem) * 100) : 0);

  const totalHdd = system.total_hdd || (system.disk_total_mb ? system.disk_total_mb * 1024 * 1024 : 0);
  const freeHdd = system.free_hdd || (system.disk_free_mb ? system.disk_free_mb * 1024 * 1024 : 0);
  const hddUsed = Math.max(0, totalHdd - freeHdd);
  const hddPercent = totalHdd > 0 ? Math.round((hddUsed / totalHdd) * 100) : 0;

  return (
    <div className="space-y-4 font-sans">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Device Information Card */}
        <div className="my-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-2xl bg-[#e8f2fe] text-[#2574db] flex items-center justify-center shrink-0">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#11141c]">Spesifikasi Hardware</h3>
              <p className="text-xs text-[#646d7e]">Identitas &amp; sistem router</p>
            </div>
          </div>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between py-2 border-b border-[#eef1f6]">
              <span className="text-[#646d7e]">Identity</span>
              <span className="text-[#11141c] font-bold">{system.identity || '-'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#eef1f6]">
              <span className="text-[#646d7e]">Board Model</span>
              <span className="text-[#333c4d] font-semibold">{system.board || system.model || system.board_name || '-'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#eef1f6]">
              <span className="text-[#646d7e]">Arsitektur</span>
              <span className="text-[#333c4d]">{system.architecture || '-'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[#eef1f6]">
              <span className="text-[#646d7e]">RouterOS</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#e6f7f1] text-[#0b805f] font-bold">
                {system.version || system.routeros_version || '-'}
              </span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-[#646d7e]">Uptime</span>
              <span className="text-[#333c4d] font-semibold">{system.uptime || '-'}</span>
            </div>
          </div>
        </div>

        {/* CPU & Processing */}
        <div className="my-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-[#efebfd] text-[#6b5ce7] flex items-center justify-center shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#11141c]">Prosesor (CPU)</h3>
                <p className="text-xs text-[#646d7e]">Beban komputasi real-time</p>
              </div>
            </div>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between py-2 border-b border-[#eef1f6]">
                <span className="text-[#646d7e]">CPU Model</span>
                <span className="text-[#333c4d] font-semibold truncate max-w-[180px]">{system.cpu || '-'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#eef1f6]">
                <span className="text-[#646d7e]">Cores / Freq</span>
                <span className="text-[#333c4d] font-semibold">
                  {system.cpu_count || 1} Core @ {system.cpu_frequency ? `${system.cpu_frequency} MHz` : '-'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <div className="flex justify-between text-xs mb-2 font-mono">
              <span className="text-[#646d7e] font-semibold">CPU Load Saat Ini</span>
              <span className={`font-extrabold ${system.cpu_load >= 80 ? 'text-[#d9385a]' : system.cpu_load >= 50 ? 'text-[#c97a12]' : 'text-[#11141c]'}`}>
                {system.cpu_load || 0}%
              </span>
            </div>
            <div className="flex items-center gap-1.5 h-3">
              <div
                className={`h-full rounded-full ${system.cpu_load >= 80 ? 'bg-[#d9385a]' : system.cpu_load >= 50 ? 'bg-[#c97a12]' : 'bg-[#2e3748]'} transition-all duration-300`}
                style={{ width: `${Math.min(100, Math.max(8, system.cpu_load || 0))}%` }}
              />
              {(system.cpu_load || 0) < 95 && <div className="flex-1 h-full rounded-full bg-[#d7dfef]" />}
            </div>
          </div>
        </div>

        {/* Memory & Storage */}
        <div className="my-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-[#e6f7f1] text-[#0e9f77] flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#11141c]">Memori &amp; Penyimpanan</h3>
                <p className="text-xs text-[#646d7e]">Kapasitas RAM &amp; Flash NAND</p>
              </div>
            </div>

            <div className="space-y-4 text-xs font-mono">
              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#646d7e] font-semibold">RAM Terpakai</span>
                  <span className="text-[#11141c] font-bold">
                    {formatBytes(ramUsed)} / {formatBytes(totalMem)} ({ramPercent}%)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 h-2.5">
                  <div
                    className="h-full rounded-full bg-[#2e3748] transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(6, ramPercent))}%` }}
                  />
                  {ramPercent < 95 && <div className="flex-1 h-full rounded-full bg-[#d7dfef]" />}
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-[#646d7e] font-semibold">Flash Terpakai</span>
                  <span className="text-[#11141c] font-bold">
                    {formatBytes(hddUsed)} / {formatBytes(totalHdd)} ({hddPercent}%)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 h-2.5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${hddPercent >= 85 ? 'bg-[#d9385a]' : 'bg-[#6b5ce7]'}`}
                    style={{ width: `${Math.min(100, Math.max(6, hddPercent))}%` }}
                  />
                  {hddPercent < 95 && <div className="flex-1 h-full rounded-full bg-[#d7dfef]" />}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#eef1f6] text-[11px] font-mono text-[#646d7e] flex justify-between font-medium">
            <span>Waktu Router: {system.time || '-'}</span>
            <span>{system.date || '-'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
