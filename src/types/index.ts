// Replace the existing file with this updated version
// ============================================================================
// TYPE DEFINITIONS - SGT Hydroedge Admin Panel
// ============================================================================

export type ConnectionStatus = "online" | "offline";
export type DeviceStatus = "active" | "inactive" | "suspended" | "maintenance" | "stolen";
export type CustomerStatus = "active" | "trial" | "suspended" | "inactive";
export type CustomerType = "customer" | "vendor" | "partner" | "dealer";
export type CommandStatus = "pending" | "sent" | "executed" | "failed" | "timeout";
export type TelemetryType = "system" | "sensor";

export interface Customer {
  id: string; // UUID
  name: string;
  email: string;
  phone?: string;
  company_name?: string;
  customer_type: CustomerType;
  status: CustomerStatus;
  parent_customer_id: string | null; // UUID
  hierarchy_level: number;
  max_devices: number;
  city?: string;
  state?: string;
  country?: string;
  /** Company-wide alert email switch. See db/migrations/004. */
  notifications_enabled?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Device {
  last_contact_at: string | undefined;
  is_online: boolean;
  last_seen: any;
  id: string; // UUID
  imei: string;
  device_name?: string;
  device_type: string;
  manufacturer: string;
  protocol?: "teltonika" | "nano";
  status: DeviceStatus;
  connection_status: ConnectionStatus;
  customer_id: string; // UUID
  asset_name?: string;
  asset_type?: string;
  sim_number?: string;
  notes?: string;
  last_latitude?: number;
  last_longitude?: number;
  last_location_time?: string;
  /** Server clock minus device clock, seconds, last measured by the ingest
   *  (migration 038). Near 0 normally; ~12 years' worth when the unit booted
   *  with an unset clock. null = not measured yet. */
  clock_offset_seconds?: number | null;
  firmware_version?: string;
  tags?: string[];
  created_at: string;
  updated_at?: string;
  tested?: boolean;
  name_locked?: boolean;
  /** Vehicle electrical system, 12 or 24 V. Drives the external-power alarm. */
  system_voltage?: number | null;
  /** FALSE = the alert scan skips this device (migration 020). */
  alerts_enabled?: boolean;
  /**
   * Analytics "Actual vs Baseline" target in km/L (migration 023). NULL/absent =
   * the tab's 10 km/L default. pg returns NUMERIC as a string, hence the union.
   */
  fuel_baseline_kmpl?: number | string | null;
  /**
   * Commissioned setpoint as the RAW Ain.1 value (millivolts), matching
   * io_records.io_value for io_id 9. Deviation alarms compare raw against raw
   * so they stay correct regardless of the amps divisor (47 FMC650, 83 FMB150,
   * 214 FMB120). Shown to users as amps. NULL = not commissioned; alarms suppressed.
   */
  set_ain1_raw?: number | null;
  /** Raw Ain.1 (mV) the unit reads with the engine off, treated as 0 A and
   *  subtracted before every amps conversion (migration 039). null = none. */
  ain1_zero_raw?: number | null;
  /**
   * Weekly customer report inclusion (migration 008). 'auto' applies the rule
   * (active + commissioned + reported within 30 days); 'always' / 'never'
   * overrule it for one device.
   */
  weekly_report?: "auto" | "always" | "never";
}

// export interface TelemetryParameter {
//   id: number;
//   name: string;
//   value: string;
//   type: TelemetryType;
//   timestamp: string;
// }
// In @/types
export interface TelemetryParameter {
  id: number | string;
  name: string;
  value: string;
  raw_value?: string;    // ← add
  unit?: string;
  type: "system" | "sensor";
  category?: string;     // ← add
  timestamp?: string;
  io_id?: number;        // ← add
}
export interface Command {
  id: number | string;
  command: string;
  status: CommandStatus;
  sent_at: string;
  executed_at?: string;
  response?: string;
  error?: string;
  error_message?: string;
}

export interface GPSRecord {
  id: number;
  device_id: string; // UUID
  timestamp: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  speed?: number;
  direction?: number;
  satellites?: number;
  hdop?: number;
}

export interface IORecord {
  id: number;
  device_id: string; // UUID
  timestamp: string;
  io_id: number;
  io_value: number;
  io_name?: string;
}

// UI State Types
export type ViewType = "devices" | "customers" | "telemetry" | "settings" | "users" | "notifications" | "alert_activity" | "firmware";
export type DeviceTab = "info" | "edit" | "telemetry" | "graphs" | "commands" | "logs" | "config" | "map" | "analytics" | "twin";

export interface AppState {
  currentView: ViewType;
  selectedDevice: Device | null;
  selectedTab: DeviceTab;
  searchQuery: string;
  customerFilter: string;
  sidebarOpen: boolean;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}