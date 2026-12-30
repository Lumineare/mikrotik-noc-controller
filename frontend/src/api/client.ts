import {
  Device,
  DeviceCreate,
  DeviceTestResult,
  FleetDevice,
  DashboardData,
  PingResult,
  BatchProgressItem,
  WirelessInterfacesResponse,
  WirelessAddData,
  WirelessUpdateData,
  TerminalResult,
  SecurityProfileDetail,
  ExportResult,
  BackupResult,
  AiDiagnoseResult,
  AiApplyResult,
  AiAutoResult,
  OptimizeJob,
  AiChatResult,
  AiModelsResult,
  AiConfigResult,
  FleetAuditResponse,
  FleetAiChatResponse,
  FleetAiActionExecuteResponse,
  AiChatSession,
  AiMemoryItem,
  FleetAiStoredMessage,
  AuthUser,
  LoginResult,
  FloorPlan,
  ApPlacement,
  CrowdedAnalysis,
  RfScanResult,
  FloorWall,
  OptimizeAndPushResult,
  TelegramConfig,
  TelegramAlertRecord,
  SupportedChannelsResponse,
  ClientPresence,
  RoamingEvent,
  ClientTrailResponse,
  LocatorStats,
  DailyClientsAverageResponse,
} from '../types';

const BASE_URL = '';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('rsam_noc_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('rsam-auth-unauthorized'));
    }
    const text = await res.text();
    let errMsg = `HTTP Error ${res.status}`;
    try {
      const json = JSON.parse(text);
      if (json.detail) errMsg = json.detail;
      else if (json.error) errMsg = json.error;
    } catch {
      if (text) errMsg = text;
    }
    throw new Error(errMsg);
  }
  return res.json();
}

export const api = {
  async getWifiDiagnostics(qs = ''): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wifi/diagnostics${qs}`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<any>(res);
  },

  // Authentication methods
  async login(username: string, password: string): Promise<LoginResult> {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    return handleResponse<LoginResult>(res);
  },

  async getMe(): Promise<{ authenticated: boolean; user: AuthUser }> {
    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<{ authenticated: boolean; user: AuthUser }>(res);
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { ...getAuthHeaders() },
      });
    } finally {
      localStorage.removeItem('rsam_noc_token');
      localStorage.removeItem('rsam_noc_user');
    }
  },

  // Device management
  async getDevices(): Promise<{ devices: Device[]; default_id?: string }> {
    const res = await fetch(`${BASE_URL}/api/devices`);
    return handleResponse(res);
  },

  async createDevice(data: DeviceCreate): Promise<{ ok: boolean; device: Device }> {
    const res = await fetch(`${BASE_URL}/api/devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async updateDevice(id: string, data: Partial<DeviceCreate>): Promise<{ ok: boolean; device: Device }> {
    const res = await fetch(`${BASE_URL}/api/devices/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteDevice(id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`${BASE_URL}/api/devices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return handleResponse(res);
  },

  async testDevice(req: { host: string; port?: number; user?: string; pass?: string }): Promise<DeviceTestResult> {
    const res = await fetch(`${BASE_URL}/api/devices/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    return handleResponse(res);
  },

  // Fleet health
  async getFleet(): Promise<{ devices: FleetDevice[]; summary: { total: number; online: number; offline: number; avg_cpu: number } }> {
    const res = await fetch(`${BASE_URL}/api/fleet`);
    const json = await handleResponse<{ ok?: boolean; fleet?: FleetDevice[]; devices?: FleetDevice[]; summary?: any }>(res);
    const devices = json.fleet || json.devices || [];
    const onlineDevs = devices.filter((d) => d.online);
    const totalCpu = onlineDevs.reduce((acc, d) => acc + (d.cpu_load || 0), 0);
    return {
      devices,
      summary: json.summary || {
        total: devices.length,
        online: onlineDevs.length,
        offline: devices.length - onlineDevs.length,
        avg_cpu: onlineDevs.length ? Math.round(totalCpu / onlineDevs.length) : 0,
      },
    };
  },

  // Device telemetry
  async getDashboard(deviceId?: string): Promise<DashboardData> {
    const url = deviceId ? `${BASE_URL}/api/dashboard?device=${encodeURIComponent(deviceId)}` : `${BASE_URL}/api/dashboard`;
    const res = await fetch(url);
    return handleResponse(res);
  },

  // Hardware Ping
  async ping(deviceId: string, target: string, count: number = 3): Promise<PingResult> {
    const url = `${BASE_URL}/api/ping?device=${encodeURIComponent(deviceId)}&host=${encodeURIComponent(target)}&count=${count}`;
    const res = await fetch(url);
    const json = await handleResponse<any>(res);
    return json.ping;
  },

  // Batch Execution with streaming NDJSON
  async executeBatch(
    payload: {
      devices: string[]; // device IDs
      action: 'script' | 'dns' | 'ntp' | 'password';
      script?: string;
      dns?: string[];
      ntp?: string[];
      new_pass?: string;
    },
    onProgress: (item: BatchProgressItem) => void
  ): Promise<void> {
    const res = await fetch(`${BASE_URL}/api/batch/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`Batch execution failed with HTTP ${res.status}`);
    }

    if (!res.body) return;
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const item = JSON.parse(line) as BatchProgressItem;
          onProgress(item);
        } catch {
          // ignore malformed line
        }
      }
    }
  },

  // Winbox Management APIs
  async getWirelessInterfaces(device?: string): Promise<WirelessInterfacesResponse> {
    const params = device ? `?device=${encodeURIComponent(device)}` : '';
    const res = await fetch(`${BASE_URL}/api/wireless/interfaces${params}`);
    return handleResponse<WirelessInterfacesResponse>(res);
  },

  async getSupportedChannels(device: string | undefined, interfaceId: string): Promise<SupportedChannelsResponse> {
    const params = new URLSearchParams();
    if (device) params.set('device', device);
    params.set('interface_id', interfaceId);
    const res = await fetch(`${BASE_URL}/api/wireless/supported-channels?${params.toString()}`);
    return handleResponse<SupportedChannelsResponse>(res);
  },

  async addWirelessInterface(data: WirelessAddData): Promise<{ status: string; message: string }> {
    const res = await fetch(`${BASE_URL}/api/wireless/interfaces/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<{ status: string; message: string }>(res);
  },

  async updateWirelessInterface(data: WirelessUpdateData): Promise<{ status: string; message: string }> {
    const res = await fetch(`${BASE_URL}/api/wireless/interfaces/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<{ status: string; message: string }>(res);
  },

  async toggleWirelessInterface(device: string, interface_id: string, disabled: boolean): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/interfaces/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, interface_id, disabled }),
    });
    return handleResponse<any>(res);
  },

  async deleteWirelessInterface(device: string, interface_id: string, name: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/interfaces/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, interface_id, name }),
    });
    return handleResponse<any>(res);
  },

  async kickWirelessClient(device: string, clientId?: string, macAddress?: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/clients/kick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, client_id: clientId, mac_address: macAddress }),
    });
    return handleResponse<any>(res);
  },

  async setClientAlias(
    macOrObj: string | { mac: string; name?: string; brand?: string; model_series?: string; vendor?: string; notes?: string },
    name?: string,
    vendor?: string,
    notes?: string,
    brand?: string,
    model_series?: string
  ): Promise<{ status: string; mac: string; name?: string; entry?: any }> {
    let payload: any;
    if (typeof macOrObj === 'object') {
      payload = macOrObj;
    } else {
      payload = {
        mac: macOrObj,
        name: name || '',
        vendor: vendor || '',
        notes: notes || '',
        brand: brand || '',
        model_series: model_series || '',
      };
    }
    const res = await fetch(`${BASE_URL}/api/wireless/clients/alias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async toggleInterface(device: string, interface_id: string, disabled: boolean): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/interfaces/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, interface_id, disabled }),
    });
    return handleResponse<any>(res);
  },

  async setInterfaceComment(device: string, interface_id: string, comment: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/interfaces/comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, interface_id, comment }),
    });
    return handleResponse<any>(res);
  },

  async rebootRouter(device: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/system/reboot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device }),
    });
    return handleResponse<any>(res);
  },

  async setRouterIdentity(device: string, identity: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/system/identity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, identity }),
    });
    return handleResponse<any>(res);
  },

  async executeTerminalCommand(device: string, command: string): Promise<TerminalResult> {
    const res = await fetch(`${BASE_URL}/api/terminal/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, command }),
    });
    return handleResponse<TerminalResult>(res);
  },

  async getDetailedSecurityProfiles(device: string): Promise<{ profiles: SecurityProfileDetail[] }> {
    const res = await fetch(`${BASE_URL}/api/wireless/security-profiles?device=${encodeURIComponent(device)}`);
    return handleResponse<{ profiles: SecurityProfileDetail[] }>(res);
  },

  async addSecurityProfile(
    device: string,
    name: string,
    wpa2_key: string,
    mode = 'dynamic-keys',
    auth_types = 'wpa2-psk'
  ): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/security-profiles/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device,
        name,
        wpa2_key,
        mode,
        authentication_types: auth_types,
      }),
    });
    return handleResponse<any>(res);
  },

  async updateSecurityProfile(
    device: string,
    profile_id: string,
    wpa2_key?: string,
    mode = 'dynamic-keys',
    auth_types = 'wpa2-psk'
  ): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/security-profiles/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device,
        profile_id,
        wpa2_key,
        mode,
        authentication_types: auth_types,
      }),
    });
    return handleResponse<any>(res);
  },

  async deleteSecurityProfile(device: string, profile_id: string, name: string): Promise<any> {
    const res = await fetch(`${BASE_URL}/api/wireless/security-profiles/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, profile_id, name }),
    });
    return handleResponse<any>(res);
  },

  async exportRouterConfig(device: string, compact = true): Promise<ExportResult> {
    const res = await fetch(`${BASE_URL}/api/system/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, compact }),
    });
    return handleResponse<ExportResult>(res);
  },

  async createRouterBackup(device: string, name?: string): Promise<BackupResult> {
    const res = await fetch(`${BASE_URL}/api/system/backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, name }),
    });
    return handleResponse<BackupResult>(res);
  },

  async getAiDiagnose(device: string): Promise<AiDiagnoseResult> {
    const res = await fetch(`${BASE_URL}/api/ai/diagnose?device=${encodeURIComponent(device)}`);
    return handleResponse<AiDiagnoseResult>(res);
  },

  async applyAiAction(device: string, action_type: string, action_params?: any): Promise<AiApplyResult> {
    const res = await fetch(`${BASE_URL}/api/ai/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, action_type, action_params }),
    });
    return handleResponse<AiApplyResult>(res);
  },

  async autoAiOptimize(
    device: string,
    opts?: { dry_run?: boolean; include_medium?: boolean; actions?: string[] }
  ): Promise<AiAutoResult> {
    const res = await fetch(`${BASE_URL}/api/ai/optimize/auto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, ...(opts || {}) }),
    });
    return handleResponse<AiAutoResult>(res);
  },

  async rollbackAiOptimize(run_id: string): Promise<{ ok: boolean; interfaces_restored: number; fasttrack_rules_removed: number }> {
    const res = await fetch(`${BASE_URL}/api/ai/optimize/rollback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ run_id }),
    });
    return handleResponse<{ ok: boolean; interfaces_restored: number; fasttrack_rules_removed: number }>(res);
  },

  async startOptimize(
    device: string | undefined,
    opts?: {
      history_window_min?: number;
      scan_duration?: number;
      dry_run?: boolean;
      fleet?: boolean;
      use_omniroute?: boolean;
      omniroute_model?: string;
      device_ids?: string[];
    }
  ): Promise<{ ok: boolean; job_id?: string; status?: string; message?: string; running?: boolean }> {
    const res = await fetch(`${BASE_URL}/api/optimize/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, ...(opts || {}) }),
    });
    return handleResponse<{ ok: boolean; job_id?: string; status?: string; message?: string; running?: boolean }>(res);
  },

  async getOptimizeCurrent(device: string): Promise<OptimizeJob> {
    const res = await fetch(`${BASE_URL}/api/optimize/current?device=${encodeURIComponent(device)}`);
    return handleResponse<OptimizeJob>(res);
  },
  async cancelOptimize(job_id: string): Promise<{ ok: boolean; status: string }> {
    const res = await fetch(`${BASE_URL}/api/optimize/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ job_id }),
    });
    return handleResponse<{ ok: boolean; status: string }>(res);
  },

  async sendAiChat(device: string, message: string, model?: string): Promise<AiChatResult> {
    const res = await fetch(`${BASE_URL}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device, message, model }),
    });
    return handleResponse<AiChatResult>(res);
  },

  async getFleetAudit(): Promise<FleetAuditResponse> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-audit`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<FleetAuditResponse>(res);
  },

  async scanFleetAudit(deviceIds?: string[]): Promise<FleetAuditResponse> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-audit/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(deviceIds && deviceIds.length > 0 ? { device_ids: deviceIds } : {}),
    });
    return handleResponse<FleetAuditResponse>(res);
  },

  async sendFleetAiChat(payload: {
    message: string;
    session_id?: string;
    model?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    auto_scan?: boolean;
    force_scan?: boolean;
  }): Promise<FleetAiChatResponse> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse<FleetAiChatResponse>(res);
  },

  async getAiSessions(): Promise<{ ok: boolean; sessions: AiChatSession[] }> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-sessions`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<{ ok: boolean; sessions: AiChatSession[] }>(res);
  },

  async createAiSession(title?: string): Promise<{ ok: boolean; session: AiChatSession }> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(title ? { title } : {}),
    });
    return handleResponse<{ ok: boolean; session: AiChatSession }>(res);
  },

  async deleteAiSession(sessionId: string): Promise<{ ok: boolean; session_id: string }> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<{ ok: boolean; session_id: string }>(res);
  },

  async getAiSessionMessages(
    sessionId: string
  ): Promise<{ ok: boolean; session_id: string; messages: FleetAiStoredMessage[] }> {
    const res = await fetch(
      `${BASE_URL}/api/ai/fleet-sessions/${encodeURIComponent(sessionId)}/messages`,
      { headers: { ...getAuthHeaders() } }
    );
    return handleResponse<{ ok: boolean; session_id: string; messages: FleetAiStoredMessage[] }>(res);
  },

  async getAiMemories(): Promise<{ ok: boolean; memories: AiMemoryItem[] }> {
    const res = await fetch(`${BASE_URL}/api/ai/memories`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<{ ok: boolean; memories: AiMemoryItem[] }>(res);
  },

  async addAiMemory(
    category: AiMemoryItem['category'],
    content: string
  ): Promise<{ ok: boolean; memory: AiMemoryItem; memories: AiMemoryItem[] }> {
    const res = await fetch(`${BASE_URL}/api/ai/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ category, content }),
    });
    return handleResponse<{ ok: boolean; memory: AiMemoryItem; memories: AiMemoryItem[] }>(res);
  },

  async deleteAiMemory(memoryId: number): Promise<{ ok: boolean; id: number; memories: AiMemoryItem[] }> {
    const res = await fetch(`${BASE_URL}/api/ai/memories/${memoryId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<{ ok: boolean; id: number; memories: AiMemoryItem[] }>(res);
  },

  async executeFleetAiAction(payload: {
    proposal_id: string;
    approved: boolean;
    dry_run: boolean;
    device_ids?: string[];
    password?: string;
  }): Promise<FleetAiActionExecuteResponse> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-actions/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse<FleetAiActionExecuteResponse>(res);
  },

  async rejectFleetAiAction(proposalId: string): Promise<{ ok: boolean; proposal_id: string; status: string }> {
    const res = await fetch(`${BASE_URL}/api/ai/fleet-actions/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ proposal_id: proposalId }),
    });
    return handleResponse<{ ok: boolean; proposal_id: string; status: string }>(res);
  },

  async getAiModels(): Promise<AiModelsResult> {
    const res = await fetch(`${BASE_URL}/api/ai/models`);
    return handleResponse<AiModelsResult>(res);
  },

  async saveAiModel(model: string): Promise<AiConfigResult> {
    const res = await fetch(`${BASE_URL}/api/ai/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model }),
    });
    return handleResponse<AiConfigResult>(res);
  },

  // Map and Floor Plan methods
  async getMapFloors(): Promise<{ status: string; floors: FloorPlan[]; placements: ApPlacement[] }> {
    const res = await fetch(`${BASE_URL}/api/map/floors`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async createFloor(data: { name: string; building?: string; image_url?: string; width_meters?: number; height_meters?: number }): Promise<{ status: string; floor: FloorPlan }> {
    const res = await fetch(`${BASE_URL}/api/map/floors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteFloor(floor_id: string): Promise<{ status: string; deleted_floor_id: string; floors?: FloorPlan[] }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async removeFloorImage(floor_id: string): Promise<{ status: string; floor_id: string }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/remove-image`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async placeDevice(floor_id: string, data: { device_id: string; x: number; y: number; tx_power_2g?: number; channel_2g?: number; tx_power_5g?: number; channel_5g?: number; radius_meters?: number }): Promise<{ status: string; placement: ApPlacement }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/placement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async removeDevicePlacement(device_id: string): Promise<{ status: string; removed_device_id: string }> {
    const res = await fetch(`${BASE_URL}/api/map/placements/${encodeURIComponent(device_id)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async uploadFloorBlueprint(file: File, floor_id?: string): Promise<{ status: string; image_url: string; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);
    if (floor_id) {
      formData.append('floor_id', floor_id);
    }
    const res = await fetch(`${BASE_URL}/api/map/upload-floor`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
      body: formData,
    });
    return handleResponse(res);
  },

  async getCrowdedAnalysis(floor_id: string): Promise<CrowdedAnalysis> {
    const res = await fetch(`${BASE_URL}/api/map/crowded-analysis/${encodeURIComponent(floor_id)}`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<CrowdedAnalysis>(res);
  },

  async scanRf(device: string, band: '2g' | '5g' = '2g', duration = 8): Promise<RfScanResult> {
    const q = new URLSearchParams({ device, band, duration: String(duration) });
    const res = await fetch(`${BASE_URL}/api/rf/scan?${q.toString()}`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse<RfScanResult>(res);
  },

  async syncHardware(floor_id: string, device_id?: string, channel_2g?: number, channel_5g?: number): Promise<{ status: string; total: number; success_count: number; results: any[]; message: string }> {
    const res = await fetch(`${BASE_URL}/api/map/sync-hardware`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ floor_id, device_id, channel_2g, channel_5g }),
    });
    return handleResponse(res);
  },

  // Wall Attenuation API
  async getFloorWalls(floor_id: string): Promise<{ status: string; floor_id: string; total: number; walls: FloorWall[] }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/walls`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async updateFloorWalls(floor_id: string, walls: FloorWall[]): Promise<{ status: string; floor_id: string; total: number; walls: FloorWall[] }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/walls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ walls }),
    });
    return handleResponse(res);
  },

  async resetRsamWalls(floor_id: string): Promise<{ status: string; floor_id: string; total: number; walls: FloorWall[]; message: string }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/walls/reset-rsam-preset`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async deleteFloorWall(floor_id: string, wall_id: string): Promise<{ status: string; floor_id: string; walls: FloorWall[] }> {
    const res = await fetch(`${BASE_URL}/api/map/floors/${encodeURIComponent(floor_id)}/walls/${encodeURIComponent(wall_id)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  // 1-Click Mass Push All APs
  async optimizeAndPushAllAps(floor_id: string): Promise<OptimizeAndPushResult> {
    const res = await fetch(`${BASE_URL}/api/map/optimize-and-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ floor_id }),
    });
    return handleResponse<OptimizeAndPushResult>(res);
  },

  // Telegram Alert API
  async getTelegramBotInfo(): Promise<{ status: string; valid: boolean; bot_username?: string; bot_name?: string; bot_id?: number; message?: string }> {
    const res = await fetch(`${BASE_URL}/api/telegram/bot-info`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async discoverTelegramChatId(payload: { bot_token?: string }): Promise<{
    status: string;
    found: boolean;
    candidates: { chat_id: string; type: string; label: string; username?: string }[];
    message: string;
  }> {
    const res = await fetch(`${BASE_URL}/api/telegram/discover-chat-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getTelegramConfig(): Promise<{ status: string; config: TelegramConfig }> {
    const res = await fetch(`${BASE_URL}/api/telegram/config`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async saveTelegramConfig(config: Partial<TelegramConfig>): Promise<{ status: string; message: string }> {
    const res = await fetch(`${BASE_URL}/api/telegram/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(config),
    });
    return handleResponse(res);
  },

  async testTelegramAlert(payload: { bot_token?: string; chat_id?: string }): Promise<{ status: string; success: boolean; message: string }> {
    const res = await fetch(`${BASE_URL}/api/telegram/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getTelegramHistory(): Promise<{ status: string; history: TelegramAlertRecord[] }> {
    const res = await fetch(`${BASE_URL}/api/telegram/history`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async clearTelegramHistory(): Promise<{ status: string; message: string }> {
    const res = await fetch(`${BASE_URL}/api/telegram/clear-history`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  // --- Client Locator & Roaming Trail ---
  async getClientLocator(params?: {
    query?: string;
    status?: string;
    band?: string;
    ssid_group?: string;
    ssid?: string;
    ap_id?: string;
    roamed_only?: boolean;
    weak_signal?: boolean;
    watched_only?: boolean;
    sort?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ status: string; total: number; watched_count?: number; limit: number; offset: number; clients: ClientPresence[] }> {
    const q = new URLSearchParams();
    if (params?.query) q.append('query', params.query);
    if (params?.status) q.append('status', params.status);
    if (params?.band) q.append('band', params.band);
    if (params?.ssid_group && params.ssid_group !== 'all') q.append('ssid_group', params.ssid_group);
    if (params?.ssid) q.append('ssid', params.ssid);
    if (params?.ap_id) q.append('ap_id', params.ap_id);
    if (params?.roamed_only) q.append('roamed_only', 'true');
    if (params?.weak_signal) q.append('weak_signal', 'true');
    if (params?.watched_only) q.append('watched_only', 'true');
    if (params?.sort) q.append('sort', params.sort);
    if (params?.limit) q.append('limit', String(params.limit));
    if (params?.offset) q.append('offset', String(params.offset));

    const res = await fetch(`${BASE_URL}/api/clients/locator?${q.toString()}`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async addClientWatch(payload: { mac?: string; query?: string; label?: string; notify_telegram?: boolean }): Promise<{ status: string; watch: any }> {
    const res = await fetch(`${BASE_URL}/api/clients/watch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async removeClientWatch(mac: string): Promise<{ status: string; mac: string; deleted: boolean }> {
    const res = await fetch(`${BASE_URL}/api/clients/watch/${encodeURIComponent(mac)}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async getClientLocatorStats(): Promise<LocatorStats> {
    const res = await fetch(`${BASE_URL}/api/clients/locator/stats`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async getDailyClientsAverage(days = 14, force = false): Promise<DailyClientsAverageResponse> {
    const res = await fetch(
      `${BASE_URL}/api/clients/daily-average?days=${encodeURIComponent(String(days))}&force=${force ? 'true' : 'false'}`,
      { headers: { ...getAuthHeaders() } }
    );
    return handleResponse(res);
  },

  async getClientTrail(mac: string): Promise<ClientTrailResponse> {
    const res = await fetch(`${BASE_URL}/api/clients/locator/${encodeURIComponent(mac)}/trail`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async pollClientLocatorNow(): Promise<{ status: string; total_seen: number; new_clients: number; roams_detected: number }> {
    const res = await fetch(`${BASE_URL}/api/clients/locator/poll-now`, {
      method: 'POST',
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  // --- Fleet Wi-Fi Sync (Bulk SSID & Password Rotation) ---
  async getFleetWifiSsids(): Promise<{
    ok: boolean;
    scanned_ok: number;
    scanned_err: number;
    total_devices: number;
    ssids: {
      ssid: string;
      ap_count: number;
      interfaces: number;
      bands: string[];
      profiles: string[];
      device_ids: string[];
      is_master?: boolean;
      master_ap_count?: number;
      master_device_ids?: string[];
    }[];
    master_ssids?: {
      ssid: string;
      ap_count: number;
      interfaces: number;
      bands: string[];
      profiles: string[];
      device_ids: string[];
    }[];
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/wifi/ssids`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async syncFleetWifi(payload: {
    action: 'rotate_password' | 'create_ssid' | 'rename_ssid' | 'delete_ssid';
    device_ids: string[];
    target_ssid: string;
    master_ssid?: string;
    new_ssid?: string;
    password?: string;
    security_mode?: 'password' | 'open';
    bands?: string[];
    vlan_mode?: 'no-tag' | 'use-tag';
    vlan_id?: number;
    hide_ssid?: boolean;
    add_bridge?: boolean;
    bridge_name?: string;
    remove_unused_profile?: boolean;
    dry_run?: boolean;
  }): Promise<{
    ok: boolean;
    dry_run: boolean;
    action: string;
    target_ssid: string;
    summary: { total: number; success: number; skipped: number; failed: number };
    results: {
      device_id: string;
      device_name: string;
      host: string;
      status: 'ok' | 'skipped' | 'error';
      actions: string[];
      message: string;
    }[];
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/wifi/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  // --- Fleet RF Neighbor & Distance Estimation ---
  async getFleetRfDistances(params?: {
    band?: 'all' | '2g' | '5g';
    env?: 'corridor' | 'hospital' | 'heavy_wall';
    window_h?: number;
    device?: string;
  }): Promise<{
    ok: boolean;
    env: string;
    env_label: string;
    path_loss_n: number;
    band: string;
    window_h: number;
    summary: {
      total_devices: number;
      scanned_devices: number;
      unscanned_devices: number;
      total_pairs: number;
      too_close_pairs: number;
      ideal_pairs: number;
      far_pairs: number;
      co_channel_pairs: number;
    };
    pairs: {
      ap_a_id: string;
      ap_a_name: string;
      ap_a_host: string;
      ap_a_group: string;
      ap_b_id: string;
      ap_b_name: string;
      ap_b_host: string;
      ap_b_group: string;
      band: string;
      rssi_dbm: number;
      rssi_ab: number | null;
      rssi_ba: number | null;
      bidirectional: boolean;
      freq_a: number | null;
      freq_b: number | null;
      channel_label: string;
      co_channel: boolean;
      distance_m: number;
      proximity: 'too_close' | 'ideal' | 'far';
      scanned_at: string;
    }[];
    per_ap: {
      device_id: string;
      device_name: string;
      host: string;
      group: string;
      scanned: boolean;
      neighbour_count: number;
      too_close_count: number;
      co_channel_count: number;
      nearest: {
        peer_id: string;
        peer_name: string;
        peer_host: string;
        band: string;
        rssi_dbm: number;
        distance_m: number;
        proximity: 'too_close' | 'ideal' | 'far';
        co_channel: boolean;
        bidirectional: boolean;
      } | null;
      neighbours: {
        peer_id: string;
        peer_name: string;
        peer_host: string;
        band: string;
        rssi_dbm: number;
        distance_m: number;
        proximity: 'too_close' | 'ideal' | 'far';
        co_channel: boolean;
        bidirectional: boolean;
      }[];
    }[];
    unscanned_aps: { id: string; name: string; host: string; group: string }[];
  }> {
    const q = new URLSearchParams();
    if (params?.band) q.append('band', params.band);
    if (params?.env) q.append('env', params.env);
    if (params?.window_h) q.append('window_h', String(params.window_h));
    if (params?.device) q.append('device', params.device);
    const res = await fetch(`${BASE_URL}/api/fleet/rf-distances?${q.toString()}`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async scanFleetRfDistances(payload: {
    device_ids: string[];
    band?: 'all' | '2g' | '5g';
    duration?: number;
  }): Promise<{
    ok: boolean;
    scanned: number;
    failed: number;
    results: { device_id: string; device_name: string; ok: boolean; bands_ok: string[]; errors: string[] }[];
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/rf-distances/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getFleetMinRssi(thresholdDbm = -78): Promise<{
    ok: boolean;
    threshold_dbm: number;
    summary: {
      total_aps: number;
      reachable_aps: number;
      configured_aps: number;
      unconfigured_aps: number;
      total_clients: number;
      total_weak_clients: number;
      edge_aps_count: number;
    };
    devices: {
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
    }[];
  }> {
    const res = await fetch(
      `${BASE_URL}/api/fleet/min-rssi?threshold_dbm=${encodeURIComponent(String(thresholdDbm))}`,
      { headers: { ...getAuthHeaders() } }
    );
    return handleResponse(res);
  },

  async applyFleetMinRssi(payload: {
    action: 'apply' | 'remove';
    threshold_dbm?: number;
    out_of_range_sec?: number;
    interface?: string;
    device_ids?: string[];
    exclude_device_ids?: string[];
    kick_existing?: boolean;
    dry_run?: boolean;
  }): Promise<{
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
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/min-rssi/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getFleetAutoRoam(): Promise<{
    ok: boolean;
    config: {
      auto_roam_24h: boolean;
      apply_roam: boolean;
      roam_thr_dbm: number;
      roam_extreme_dbm: number;
      roam_alt_min_dbm: number;
      roam_margin_db: number;
      roam_interval_min: number;
      roam_expire_min: number;
    };
    state: {
      last_run_at: string | null;
      last_ts: number;
      planned: number;
      kicked: number;
      applied: number;
      last_error: string | null;
    };
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/auto-roam`, {
      headers: { ...getAuthHeaders() },
    });
    return handleResponse(res);
  },

  async saveFleetAutoRoamConfig(payload: {
    auto_roam_24h?: boolean;
    roam_thr_dbm?: number;
    roam_extreme_dbm?: number;
    roam_interval_min?: number;
    roam_expire_min?: number;
  }): Promise<{ ok: boolean; config: any }> {
    const res = await fetch(`${BASE_URL}/api/fleet/auto-roam/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async runFleetAutoRoam(dry_run = false): Promise<{
    ok: boolean;
    dry_run: boolean;
    planned: number;
    applied: number;
    kicked: number;
    rules: any[];
  }> {
    const res = await fetch(`${BASE_URL}/api/fleet/auto-roam/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ dry_run }),
    });
    return handleResponse(res);
  },
};
