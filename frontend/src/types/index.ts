export interface Device {
  id: string;
  name: string;
  host: string;
  port: number;
  user: string;
  group: string;
  is_default: boolean;
  has_pass?: boolean;
}

export interface DeviceCreate {
  id?: string;
  name?: string;
  host: string;
  port?: number;
  user?: string;
  pass?: string;
  group?: string;
  is_default?: boolean;
}

export interface DeviceTestResult {
  ok: boolean;
  identity?: string;
  board?: string;
  version?: string;
  uptime?: string;
  cpu_load?: string | number;
  error?: string;
}

export interface FleetDevice {
  id: string;
  name: string;
  host: string;
  port: number;
  user: string;
  group: string;
  is_default: boolean;
  online: boolean;
  identity: string;
  board: string;
  version: string;
  uptime: string;
  cpu_load: number;
  clients_count?: number | null;
  error?: string;
}

export interface SystemInfo {
  identity: string;
  routeros_version?: string;
  version?: string;
  board_name?: string;
  board?: string;
  model: string;
  architecture: string;
  cpu: string;
  cpu_count: string | number;
  cpu_frequency: string | number;
  cpu_load: number;
  free_memory?: number;
  total_memory?: number;
  free_hdd?: number;
  total_hdd?: number;
  memory_free_mb?: number;
  memory_total_mb?: number;
  memory_used_pct?: number;
  disk_free_mb?: number;
  disk_total_mb?: number;
  uptime: string;
  time?: string;
  date?: string;
  time_zone_name?: string;
  clock?: string;
}

export interface WirelessClient {
  mac: string;
  brand?: string;
  model_series?: string;
  device_name?: string;
  vendor?: string;
  is_custom_name?: boolean;
  device_type?: 'custom' | 'mobile' | 'laptop' | 'tablet' | 'vendor' | 'unknown';
  interface: string;
  uptime: string;
  signal_strength: string | number;
  signal_to_noise?: string | number;
  tx_rate?: string;
  rx_rate?: string;
  ssid?: string;
  ip?: string;
  comment?: string;
}

export interface InterfaceItem {
  id: string;
  name: string;
  type: string;
  running: boolean;
  disabled: boolean;
  mac_address?: string;
  mtu?: string | number;
  rx_byte?: number;
  tx_byte?: number;
  rx_packet?: number;
  tx_packet?: number;
  rx_error?: number;
  tx_error?: number;
  rx_bps?: number;
  tx_bps?: number;
  comment?: string;
}

export interface ArpItem {
  id: string;
  address: string;
  mac_address: string;
  interface: string;
  published: boolean;
  invalid: boolean;
  DHCP: boolean;
  dynamic: boolean;
  complete: boolean;
  comment?: string;
}

export interface DnsCacheItem {
  id: string;
  name: string;
  type: string;
  data: string;
  ttl: string;
}

export interface FirewallRule {
  id: string;
  chain: string;
  action: string;
  bytes: number;
  packets: number;
  disabled: boolean;
  comment?: string;
  protocol?: string;
  src_address?: string;
  dst_address?: string;
  dst_port?: string;
  in_interface?: string;
  out_interface?: string;
  to_addresses?: string;
  to_ports?: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  port: number;
  disabled: boolean;
  address?: string;
}

export interface UserItem {
  id: string;
  name: string;
  group: string;
  disabled: boolean;
  comment?: string;
  last_logged_in?: string;
}

export interface LogItem {
  id: string;
  time: string;
  topics: string;
  message: string;
}

export interface PingResult {
  host: string;
  count: number;
  transmitted: number;
  received: number;
  packet_loss: number;
  min_rtt?: string;
  avg_rtt?: string;
  max_rtt?: string;
  raw?: Array<{
    seq: number;
    host: string;
    size: number;
    ttl: number;
    time: string;
    status?: string;
  }>;
}

export interface DashboardData {
  device_id: string;
  device_name: string;
  system: SystemInfo;
  wireless: WirelessClient[];
  interfaces: InterfaceItem[];
  network: {
    arp: ArpItem[];
    dns_cache: DnsCacheItem[];
    addresses?: Array<{
      address: string;
      network: string;
      interface: string;
      disabled: boolean;
      dynamic: boolean;
    }>;
    routes?: Array<{
      dst: string;
      gateway: string;
      distance: string | number;
      active: boolean;
      static: boolean;
    }>;
    dhcp_clients?: Array<{
      interface: string;
      address: string;
      status: string;
      gateway: string;
      expires?: string;
    }>;
  };
  firewall: {
    filter: FirewallRule[];
    nat: FirewallRule[];
  };
  services: {
    services: ServiceItem[];
    users: UserItem[];
    groups: any[];
  };
  logs: LogItem[];
  throughput: {
    rx_bps: number;
    tx_bps: number;
  };
}

export interface BatchProgressItem {
  device_id: string;
  name: string;
  host: string;
  status: 'pending' | 'running' | 'ok' | 'failed';
  output?: string;
  error?: string;
}

export interface WirelessInterface {
  id: string;
  name: string;
  ssid: string;
  interface_type: string;
  master_interface: string;
  disabled: boolean;
  running: boolean;
  security_profile: string;
  vlan_mode: string;
  vlan_id: string;
  mac_address: string;
  band: string;
  frequency: string;
  channel_width?: string;
  clients_count: number;
  hide_ssid: boolean;
  comment?: string;
}

export interface WirelessInterfacesResponse {
  interfaces: WirelessInterface[];
  security_profiles: string[];
  master_options: string[];
}

export interface WirelessAddData {
  device?: string;
  name?: string;
  master_interface: string;
  ssid: string;
  security_mode: 'open' | 'password' | 'existing';
  security_profile?: string;
  password?: string;
  vlan_mode: 'no-tag' | 'use-tag';
  vlan_id?: string;
  add_bridge: boolean;
  bridge_name?: string;
  hide_ssid: boolean;
}

export interface SupportedChannel {
  channel: number;
  freq: number;
  width?: number;
  is_dfs: boolean;
  max_power?: string | null;
  max_width?: number;
}

export interface SupportedChannelsResponse {
  status: string;
  interface: string;
  band: '2g' | '5g';
  country: string;
  frequency_mode: string;
  current_frequency: string;
  current_channel_width: string;
  channels: SupportedChannel[];
  source: string;
}

export interface WirelessUpdateData {
  device?: string;
  interface_id: string;
  ssid?: string;
  frequency?: string;
  channel_width?: string;
  band?: string;
  security_mode?: 'open' | 'password' | 'existing';
  security_profile?: string;
  password?: string;
  vlan_mode?: 'no-tag' | 'use-tag';
  vlan_id?: string;
  hide_ssid?: boolean;
  disabled?: boolean;
}

export interface TerminalResult {
  status: string;
  command: string;
  output: string;
}

export interface SecurityProfileDetail {
  id: string;
  name: string;
  mode: string;
  authentication_types: string;
  unicast_ciphers: string;
  group_ciphers: string;
  wpa2_key: string;
  management_protection: string;
  default: boolean;
}

export interface ExportResult {
  status: string;
  filename: string;
  content: string;
}

export interface BackupResult {
  status: string;
  filename: string;
  message: string;
}

export interface AiRecommendation {
  id: string;
  category: 'wireless' | 'storage' | 'security' | 'performance';
  severity: 'critical' | 'warning' | 'info' | 'optimal';
  title: string;
  description: string;
  impact: string;
  command: string;
  action_type: string;
  action_label: string;
  action_params: Record<string, any>;
}

export interface AiDiagnoseResult {
  score: number;
  grade: string;
  status: string;
  device: string;
  model: string;
  cpu_load: number;
  free_mem_mb: number;
  free_hdd_kb: number;
  client_count: number;
  recommendations: AiRecommendation[];
  highlights: string[];
  diagnosed_at: string;
}

export interface AiApplyResult {
  status: string;
  message: string;
}

export interface AiAutoStep {
  action_type: string;
  label: string;
  title?: string;
  ok: boolean;
  message?: string;
  error?: string;
  command?: string;
}

export interface AiAutoSkipped {
  id?: string;
  action_type?: string;
  title?: string;
  reason: string;
}

export interface AiAutoResult {
  ok: boolean;
  dry_run?: boolean;
  run_id?: string | null;
  steps?: AiAutoStep[];
  would_apply?: Array<{ action_type: string; title?: string; command?: string }>;
  skipped?: AiAutoSkipped[];
  applied?: number;
  failed?: number;
  score_before?: number;
  score_after?: number | null;
  score?: number;
  grade?: string;
  message?: string;
  rollback_hint?: string;
}

export interface OptimizeStage {
  key: string;
  name: string;
  eta: string;
  status: string;
  started?: number | null;
  ended?: number | null;
}

export interface OptimizeJob {
  ok: boolean;
  job_id: string;
  device?: string;
  status: string;
  stage: string;
  stage_index?: number;
  progress_pct: number;
  stages: OptimizeStage[];
  details: Record<string, any>;
  run_id?: string | null;
  started?: number;
  error?: string | null;
  message?: string;
}

export interface AiChatResult {
  reply: string;
  timestamp: string;
  engine?: string;
  model?: string;
}

export interface AiModelPreset {
  id: string;
  name: string;
  desc: string;
}

export interface AiModelsResult {
  status: string;
  current_model: string;
  popular_presets: AiModelPreset[];
  available_models: string[];
}

export interface AiConfigResult {
  status: string;
  message?: string;
  config: { model: string };
}

export interface RfChannelNeighbour {
  ssid: string;
  bssid: string;
  signal: number;
  freq: number;
  overlap: number;
}

export interface RfChannelInfo {
  channel: number;
  freq: number;
  aps: number;
  strong_aps: number;
  avg_signal: number | null;
  max_signal: number | null;
  noise_floor: number | null;
  effective_dbm: number;
  load: number;
  quality: number;
  grade: string;
  grade_key: 'excellent' | 'good' | 'fair' | 'poor' | 'critical' | 'unmeasured';
  is_dfs?: boolean;
  non_overlapping?: boolean;
  measured?: boolean;
  usage_pct?: number | null;
  neighbours: RfChannelNeighbour[];
}

export interface RfBssEntry {
  bssid: string;
  ssid: string;
  freq: number;
  width: number;
  protocol: string;
  tx_power: number | null;
  signal: number;
  noise_floor: number;
  snr: number;
  is_internal?: boolean;
  internal_device_name?: string | null;
  internal_iface?: string | null;
  is_rogue?: boolean;
  rogue_reason?: string | null;
}

export interface RfScanResult {
  status: string;
  device_id: string;
  device_name: string;
  band: '2g' | '5g';
  interface: string;
  duration_s: number;
  scanned_at: string;
  total_bss_detected: number;
  rogue_count?: number;
  scan_mode?: string;
  freq_usage?: { freq: number; use_pct: number; noise_floor: number }[];
  rogues?: RfBssEntry[];
  current_channel: {
    channel: number;
    freq: number;
    width: string;
    ssid: string;
    interface: string;
  };
  current_channel_quality: number | null;
  current_channel_grade: string | null;
  best_channels: RfChannelInfo[];
  channels: RfChannelInfo[];
  bss_list: RfBssEntry[];
}

export interface AuthUser {
  username: string;
  name: string;
  role: string;
  email: string;
  login_time: string;
}

export interface LoginResult {
  status: string;
  token: string;
  user: AuthUser;
}

export interface FloorWall {
  id: string;
  name?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: 'lead_shield' | 'concrete' | 'brick' | 'drywall' | 'glass';
  loss_db: number;
}

export interface FloorPlan {
  id: string;
  name: string;
  building: string;
  image_url: string;
  width_meters: number;
  height_meters: number;
  walls?: FloorWall[];
}

export interface ApPlacement {
  device_id: string;
  floor_id: string;
  x: number;
  y: number;
  tx_power_2g: number;
  channel_2g: number;
  tx_power_5g: number;
  channel_5g: number;
  radius_meters: number;
  device_name?: string;
  device_host?: string;
  device_model?: string;
  is_online?: boolean;
  clients_count?: number;
  has_5g?: boolean;
}

export interface ChannelConflict {
  type: 'co-channel-2.4' | 'co-channel-5';
  severity: 'high' | 'medium';
  device_a: { id: string; name: string };
  device_b: { id: string; name: string };
  band: string;
  channel: number;
  distance_m: number;
  reason: string;
}

export interface CrowdedAnalysis {
  status: string;
  floor_id: string;
  floor_name: string;
  total_placed_aps: number;
  conflicts_count: number;
  conflicts: ChannelConflict[];
  channel_distribution_2g: Record<string, number>;
  channel_distribution_5g: Record<string, number>;
  recommendations: string[];
}

export interface TelegramConfig {
  enabled: boolean;
  bot_token?: string;
  bot_token_masked?: string;
  has_token?: boolean;
  chat_id: string;
  bot_control_enabled?: boolean;
  allowed_chat_ids?: string[];
  bot_poller_running?: boolean;
  bot_username?: string;
  bot_last_error?: string;
  notify_on_down: boolean;
  notify_on_recovery: boolean;
  notify_on_high_cpu: boolean;
  cpu_threshold_pct: number;
  notify_on_ethernet_downgrade: boolean;
  notify_on_rf_conflict: boolean;
  check_interval_sec: number;
  down_confirm_strikes?: number;
  down_cooldown_sec?: number;
}

export interface TelegramAlertRecord {
  id: string;
  timestamp: string;
  status: 'success' | 'failed';
  error?: string;
  text: string;
}

export interface OptimizeAndPushResult {
  status: string;
  floor_id: string;
  floor_name: string;
  total: number;
  success_count: number;
  results: Array<{
    device_id: string;
    device_name?: string;
    status: string;
    channel_2g?: number;
    channel_5g?: number;
    details?: string[];
    error?: string;
  }>;
  message: string;
}

export interface ClientPresence {
  mac: string;
  ip?: string;
  device_name: string;
  brand?: string;
  model_series?: string;
  device_type?: string;
  vendor?: string;
  is_custom_name: number | boolean;
  ap_id: string;
  ap_name: string;
  ap_host?: string;
  interface?: string;
  band?: string;
  ssid?: string;
  signal_dbm?: number;
  signal_raw?: string;
  tx_rate?: string;
  rx_rate?: string;
  uptime?: string;
  first_seen: number;
  last_seen: number;
  status: 'online' | 'offline';
  roam_count: number;
  is_randomized?: boolean;
  floor_id?: string;
  floor_name?: string;
  floor_x?: number;
  floor_y?: number;
  has_floor_map?: boolean;
  is_watched?: boolean;
}

export interface RoamingEvent {
  id: number;
  timestamp: number;
  time_str: string;
  mac: string;
  event_type: 'ASSOCIATED' | 'ROAMED' | 'DISCONNECTED' | 'RECONNECTED';
  from_ap_id?: string;
  from_ap_name?: string;
  from_signal_dbm?: number;
  from_band?: string;
  to_ap_id: string;
  to_ap_name: string;
  to_signal_dbm?: number;
  to_band?: string;
  to_interface?: string;
  to_ssid?: string;
  to_ip?: string;
  details?: string;
  delta_signal?: number;
  to_floor?: {
    floor_id?: string;
    floor_name?: string;
    x?: number;
    y?: number;
  } | null;
  from_floor?: {
    floor_id?: string;
    floor_name?: string;
    x?: number;
    y?: number;
  } | null;
}

export interface ClientTrailResponse {
  status: string;
  client: ClientPresence;
  trail: RoamingEvent[];
  total_events: number;
}

export interface LocatorStats {
  status: string;
  total_tracked: number;
  online_now: number;
  offline_count: number;
  weak_signal_count: number;
  roamed_clients_count: number;
  roams_today: number;
  band_distribution: Record<string, number>;
  ssid_group_counts?: {
    rsu: number;
    free_rsu: number;
    other: number;
  };
  top_roamers: Array<{
    mac: string;
    ip?: string;
    device_name: string;
    brand?: string;
    model_series?: string;
    device_type?: string;
    ap_name: string;
    roam_count: number;
    signal_dbm?: number;
  }>;
  recent_roams: Array<{
    id: number;
    timestamp: number;
    time_str: string;
    mac: string;
    event_type: string;
    from_ap_name?: string;
    to_ap_name: string;
    from_signal_dbm?: number;
    to_signal_dbm?: number;
    to_band?: string;
    details?: string;
    device_name?: string;
    brand?: string;
    model_series?: string;
  }>;
  top_aps: Array<{
    ap_id: string;
    ap_name: string;
    count: number;
  }>;
}

export interface DailyClientPoint {
  day: string;
  avg_clients: number;
  min_clients: number;
  max_clients: number;
  avg_2g: number;
  avg_5g: number;
  unique_macs: number;
  samples: number;
  avg_aps: number;
  is_today: boolean;
}

export interface DailyClientsSummary {
  overall_avg_clients: number;
  peak_day: {
    day: string;
    avg_clients: number;
    max_clients: number;
  } | null;
  lowest_day: {
    day: string;
    avg_clients: number;
    min_clients: number;
  } | null;
  latest_day: {
    day: string;
    avg_clients: number;
    max_clients: number;
    is_today: boolean;
  } | null;
  total_days: number;
}

export interface DailyClientsAverageResponse {
  status: string;
  days_requested: number;
  days_available: number;
  series: DailyClientPoint[];
  summary: DailyClientsSummary;
  generated_at: number;
}

export interface FleetAuditIssue {
  severity: 'critical' | 'warning' | 'info';
  category: 'ssid' | 'password' | 'vlan' | 'radio' | 'bridge' | 'security' | 'system' | 'offline';
  message: string;
}

export interface FleetAuditWireless {
  name: string;
  is_master: boolean;
  master_interface: string;
  band: string;
  ssid: string;
  disabled: boolean;
  hide_ssid: boolean;
  frequency: string;
  channel_width: string;
  tx_power: string;
  country: string;
  frequency_mode: string;
  vlan_mode: string;
  vlan_id: string;
  vlan_label: string;
  security_profile: string;
  security_mode: string;
  password_set: boolean;
  password_broken: boolean;
  password_len: number;
  password_hash: string;
  uses_legacy_crypto: boolean;
  in_bridge: boolean;
}

export interface FleetAuditDevice {
  device_id: string;
  device_name: string;
  host: string;
  group: string;
  online: boolean;
  error: string | null;
  identity: string;
  board: string;
  version: string;
  uptime: string;
  cpu_load: number;
  free_mem_mb: number;
  free_hdd_kb: number;
  wireless: FleetAuditWireless[];
  security_profiles_count: number;
  insecure_services: string[];
  dns_remote_requests: boolean;
  has_min_rssi: boolean;
  issues: FleetAuditIssue[];
  critical_count: number;
  warning_count: number;
  info_count: number;
  has_ssid_issue: boolean;
  has_password_issue: boolean;
  has_vlan_issue: boolean;
  has_radio_issue: boolean;
  has_security_issue: boolean;
}

export interface FleetAuditSsidBaseline {
  ssid: string;
  is_standard: boolean;
  ap_count: number;
  missing_ap_count: number;
  enabled_ap_count: number;
  band_2g_ap_count: number;
  band_5g_ap_count: number;
  expected_dual_band: boolean;
  expected_password_set: boolean;
  pwd_set_ifaces: number;
  open_ifaces: number;
  majority_password_hash: string;
  password_hash_variants: Array<{
    hash: string;
    ap_count: number;
    sample_aps: string[];
  }>;
  majority_vlan: string;
  is_master_ssid: boolean;
}

export interface FleetAuditSummary {
  total_aps: number;
  online_aps: number;
  offline_aps: number;
  clean_aps: number;
  aps_with_issues: number;
  ssid_issue_aps: number;
  password_issue_aps: number;
  password_missing_aps: number;
  password_mismatch_aps: number;
  vlan_issue_aps: number;
  radio_issue_aps: number;
  security_issue_aps: number;
}

export interface FleetAuditResponse {
  ok: boolean;
  scanned: boolean;
  scanned_at?: number;
  scanned_at_str?: string;
  duration_sec?: number;
  summary: FleetAuditSummary | null;
  ssid_baselines: FleetAuditSsidBaseline[];
  devices: FleetAuditDevice[];
}

export interface FleetAiProposalDevice {
  id: string;
  name: string;
  host: string;
  online: boolean;
}

export interface FleetAiProposal {
  proposal_id: string;
  action:
    | 'sync_password_from_majority'
    | 'rotate_password'
    | 'create_ssid'
    | 'rename_ssid'
    | 'delete_ssid'
    | 'enable_radio'
    | 'disable_radio'
    | 'set_vlan'
    | 'add_bridge_port'
    | 'harden_services';
  action_label: string;
  title: string;
  summary: string;
  risk: 'low' | 'medium' | 'high';
  devices: FleetAiProposalDevice[];
  device_ids: string[];
  params: Record<string, any>;
  requires_password_input?: boolean;
  optional_password_input?: boolean;
  status: 'pending' | 'executed' | 'partial' | 'failed' | 'rejected';
  created_at?: number;
  last_result?: FleetAiActionExecuteResponse;
}

export interface AiChatSession {
  session_id: string;
  title: string;
  message_count: number;
  created_at: number;
  updated_at: number;
  updated_at_str: string;
}

export interface AiMemoryItem {
  id: number;
  category: 'exception' | 'rule' | 'preference' | 'note';
  content: string;
  source: 'manual' | 'ai' | 'user';
  created_at: number;
  updated_at: number;
  updated_at_str: string;
}

export interface FleetAiStoredMessage {
  id?: number;
  sender: 'user' | 'ai';
  text: string;
  time: string;
  engine?: string;
  didScan?: boolean;
  proposals?: FleetAiProposal[];
  savedMemories?: AiMemoryItem[];
}

export interface FleetAiActionResultItem {
  device_id: string;
  device_name: string;
  host: string;
  status: 'ok' | 'skipped' | 'error';
  actions: string[];
  message: string;
}

export interface FleetAiActionExecuteResponse {
  ok: boolean;
  proposal_id: string;
  action: string;
  dry_run: boolean;
  status: 'pending' | 'executed' | 'partial' | 'failed' | 'rejected';
  note: string;
  summary: {
    total: number;
    success: number;
    skipped: number;
    failed: number;
  };
  results: FleetAiActionResultItem[];
  audit?: FleetAuditResponse | null;
}

export interface FleetAiChatResponse {
  ok: boolean;
  session_id: string;
  reply: string;
  timestamp: string;
  engine: string;
  model: string;
  did_scan: boolean;
  scanned_at?: number;
  scanned_at_str?: string;
  audit?: FleetAuditResponse | null;
  proposed_actions?: FleetAiProposal[];
  saved_memories?: AiMemoryItem[];
  memories?: AiMemoryItem[] | null;
}



