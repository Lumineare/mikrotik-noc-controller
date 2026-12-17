import React from 'react';
import {
  Clock,
  Edit2,
  Trash2,
  RefreshCw,
  ChevronRight,
  Users,
} from 'lucide-react';
import { FleetDevice, Device } from '../types';

interface DeviceCardProps {
  device: FleetDevice | Device;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onOpenDashboard: (id: string) => void;
  onEdit: (device: Device) => void;
  onDelete: (id: string, name: string) => void;
  onTestConnection: (device: Device | FleetDevice) => Promise<void>;
  isTesting?: boolean;
}

export const DeviceCard: React.FC<DeviceCardProps> = ({
  device,
  isSelected,
  onToggleSelect,
  onOpenDashboard,
  onEdit,
  onDelete,
  onTestConnection,
  isTesting,
}) => {
  const isFleet = 'online' in device;
  const fleetData = isFleet ? (device as FleetDevice) : null;
  const isOnline = fleetData ? !!fleetData.online : false;
  const cpuLoad = fleetData?.cpu_load ?? 0;
  const clientsCount = fleetData?.clients_count ?? null;
  const isOverloadClients = isOnline && clientsCount !== null && clientsCount >= 35;
  const isHighCpu = isOnline && cpuLoad >= 70;
  const hasRealGroup = Boolean(device.group && device.group.toLowerCase() !== 'default');

  let clientTextColor = 'text-[#2574db]';
  if (clientsCount === null || clientsCount === 0) {
    clientTextColor = 'text-[#8b95a7]';
  } else if (clientsCount >= 35) {
    clientTextColor = 'text-[#d9385a]';
  } else if (clientsCount >= 25) {
    clientTextColor = 'text-[#c97a12]';
  }

  let cpuBarColor = 'bg-[#2e3748]';
  let cpuTextColor = 'text-[#11141c]';
  if (cpuLoad >= 80) {
    cpuBarColor = 'bg-[#d9385a]';
    cpuTextColor = 'text-[#d9385a]';
  } else if (cpuLoad >= 50) {
    cpuBarColor = 'bg-[#c97a12]';
    cpuTextColor = 'text-[#c97a12]';
  }

  const shortVersion = fleetData?.version
    ? `v${fleetData.version.replace(/\s*\(stable\)/i, '')}`
    : '';
  const boardModel = fleetData?.board || '';

  return (
    <article
      onClick={() => onOpenDashboard(device.id)}
      className={`group relative rounded-[24px] p-4 transition-all duration-150 flex flex-col justify-between cursor-pointer border shadow-xs ${
        isSelected
          ? 'bg-[#edf2fa] border-[#7c8ea9] ring-1 ring-[#7c8ea9]/40'
          : !isOnline
          ? 'bg-[#fff9fa] border-[#f3c6d0] hover:border-[#e79aad]'
          : isHighCpu
          ? 'bg-[#fffdf7] border-[#f3dbb1] hover:border-[#e6ba71]'
          : 'bg-white border-[#e6eaf2] hover:border-[#c8d2e6] hover:shadow-md'
      }`}
    >
      <div>
        {/* Top Row: Checkbox + Name + Status Pill */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <input
              type="checkbox"
              checked={isSelected}
              onClick={(e) => e.stopPropagation()}
              onChange={() => onToggleSelect(device.id)}
              aria-label={`Pilih ${device.name} untuk batch script`}
              className="mt-1 w-4 h-4 rounded-md border-[#cbd2e1] accent-[#2e3748] cursor-pointer shrink-0"
              title="Pilih untuk Aksi Massal"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    !isOnline ? 'bg-[#d9385a]' : isHighCpu ? 'bg-[#c97a12]' : 'bg-[#0e9f77]'
                  }`}
                  aria-hidden="true"
                />
                <h3 className="font-extrabold text-[13.5px] text-[#11141c] group-hover:text-[#2574db] truncate transition-colors">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDashboard(device.id);
                    }}
                    className="text-left truncate max-w-full block"
                    title={device.name}
                  >
                    {device.name}
                  </button>
                </h3>
              </div>

              <div className="text-[11px] font-mono text-[#646d7e] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="text-[#333c4d] font-medium">{device.host}</span>
                {boardModel && (
                  <>
                    <span className="text-[#cbd2e1]">·</span>
                    <span className="truncate">{boardModel}</span>
                  </>
                )}
                {shortVersion && (
                  <>
                    <span className="text-[#cbd2e1]">·</span>
                    <span className="shrink-0">{shortVersion}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                isOnline
                  ? 'bg-[#e6f7f1] text-[#0b805f]'
                  : 'bg-[#fdecef] text-[#c22548]'
              }`}
            >
              {isOnline ? 'Online' : 'Offline'}
            </span>
            {hasRealGroup && (
              <span className="text-[10px] font-mono px-2 py-0.5 bg-[#eef1f6] text-[#475166] rounded-full font-semibold truncate max-w-[110px]">
                {device.group}
              </span>
            )}
          </div>
        </div>

        {/* Segmented Pill Telemetry Strip */}
        {isOnline ? (
          <div className="mt-3.5 pt-3 border-t border-[#eef1f6] flex items-center justify-between gap-3 text-[11px] font-mono">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] text-[#646d7e] font-semibold">CPU</span>
                <span className={`text-[11px] font-bold tabular-nums ${cpuTextColor}`}>{cpuLoad}%</span>
              </div>
              <div className="w-full flex items-center gap-1 h-2">
                <div
                  className={`h-full rounded-full ${cpuBarColor} transition-all duration-300`}
                  style={{ width: `${Math.min(100, Math.max(8, cpuLoad))}%` }}
                />
                {cpuLoad < 95 && <div className="flex-1 h-full rounded-full bg-[#e3e7f0]" />}
              </div>
            </div>

            <div className="h-7 w-px bg-[#eef1f6] shrink-0" />

            <div
              className="text-center shrink-0 min-w-[44px]"
              title={
                clientsCount === null
                  ? 'Bukan interface Wi-Fi / tidak terbaca'
                  : clientsCount === 0
                  ? 'Online tapi 0 klien Wi-Fi aktif'
                  : isOverloadClients
                  ? `${clientsCount} klien Wi-Fi aktif (Overload)`
                  : `${clientsCount} klien Wi-Fi aktif`
              }
            >
              <div className="text-[10px] text-[#646d7e] font-semibold">Klien</div>
              <div className={`flex items-center justify-center gap-1 mt-0.5 font-bold tabular-nums ${clientTextColor}`}>
                <Users className="w-3 h-3" aria-hidden="true" />
                <span>{clientsCount === null ? '-' : clientsCount}</span>
              </div>
            </div>

            <div className="h-7 w-px bg-[#eef1f6] shrink-0" />

            <div className="text-right shrink-0">
              <div className="text-[10px] text-[#646d7e] font-semibold">Uptime</div>
              <div className="text-[#333c4d] flex items-center justify-end gap-1 mt-0.5 tabular-nums">
                <Clock className="w-3 h-3 text-[#8b95a7]" aria-hidden="true" />
                <span>{fleetData?.uptime || '-'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3.5 pt-3 border-t border-[#f5d0d8] text-[11px] font-mono text-[#c22548] truncate">
            {fleetData?.error || 'Tidak merespons pada port 8728'}
          </div>
        )}
      </div>

      {/* Quiet Footer */}
      <div
        className="flex items-center justify-between pt-3 mt-3 border-t border-[#eef1f6]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onOpenDashboard(device.id)}
          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#646d7e] group-hover:text-[#11141c] transition-colors cursor-pointer"
        >
          <span>Kelola Router</span>
          <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onTestConnection(device)}
            disabled={isTesting}
            aria-label={`Tes koneksi ${device.name}`}
            className="w-7 h-7 flex items-center justify-center text-[#646d7e] hover:text-[#2574db] hover:bg-[#e8f2fe] rounded-full transition-colors cursor-pointer disabled:opacity-50"
            title="Tes Koneksi Socket API Port 8728"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin text-[#2574db]' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onEdit(device as Device)}
            aria-label={`Edit ${device.name}`}
            className="w-7 h-7 flex items-center justify-center text-[#646d7e] hover:text-[#c97a12] hover:bg-[#fef5e6] rounded-full transition-colors cursor-pointer"
            title="Edit Data / Kredensial"
          >
            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(device.id, device.name)}
            aria-label={`Hapus ${device.name}`}
            className="w-7 h-7 flex items-center justify-center text-[#646d7e] hover:text-[#d9385a] hover:bg-[#fdecef] rounded-full transition-colors cursor-pointer"
            title="Hapus Perangkat"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};
