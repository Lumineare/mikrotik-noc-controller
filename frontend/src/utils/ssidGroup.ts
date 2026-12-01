export type SsidGroupFilter = 'all' | 'rsu' | 'free_rsu' | 'other';
export type SsidGroup = 'rsu' | 'free_rsu' | 'other';

/**
 * Klasifikasikan SSID klien ke kategori RSU (internal RS), Free RSU (tamu/gratis), atau Lainnya.
 * Jika field `ssid` kosong (mis. data lama sebelum poll ulang), fallback ke konvensi interface
 * MikroTik RSAM (wlan1/wlan2 = RSU, wlan3/wlan4 = Free RSU).
 */
export function classifySsidGroup(ssid?: string | null, ifaceName?: string | null): SsidGroup {
  const low = (ssid || '').trim().toLowerCase();
  if (low) {
    if (low.includes('free')) return 'free_rsu';
    if (low.includes('rsu') || low.includes('anwar') || low.includes('rsam')) return 'rsu';
    return 'other';
  }
  const ifLow = (ifaceName || '').trim().toLowerCase();
  if (ifLow === 'wlan3' || ifLow === 'wlan4' || ifLow.includes('free')) return 'free_rsu';
  if (ifLow === 'wlan1' || ifLow === 'wlan2') return 'rsu';
  return 'other';
}

export function ssidGroupLabel(group: SsidGroup): string {
  if (group === 'free_rsu') return 'Free RSU';
  if (group === 'rsu') return 'RSU';
  return 'SSID Lain';
}

export function ssidGroupBadgeClass(group: SsidGroup): string {
  if (group === 'free_rsu') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (group === 'rsu') {
    return 'bg-blue-50 text-blue-700 border-blue-200';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200';
}
