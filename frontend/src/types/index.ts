export interface Area {
  id: number
  name: string
  description?: string
  location?: string
  created_at: string
  updated_at?: string
}

export interface Pipeline {
  id: number
  name: string
  area_id: number
  description?: string
  diameter?: number
  length?: number
  material?: string
  created_at: string
  updated_at?: string
}

export interface Device {
  id: number
  device_code: string
  name: string
  device_type?: string
  area_id?: number
  pipeline_id?: number
  location?: string
  longitude?: number
  latitude?: number
  is_online: boolean
  last_heartbeat?: string
  status: string
  config?: Record<string, any>
  created_at: string
  updated_at?: string
}

export interface RealtimeData {
  device_code: string
  device_name: string
  pressure: number
  flow_rate: number
  cumulative_flow: number
  temperature: number
  timestamp: string
  is_online: boolean
}

export interface HistoryData {
  timestamp: string
  pressure?: number
  flow_rate?: number
  cumulative_flow?: number
  temperature?: number
}

export interface Alert {
  id: number
  device_id: number
  alert_type: string
  level: 'warning' | 'alarm'
  parameter: string
  value: number
  threshold: number
  message: string
  status: string
  acknowledged: boolean
  acknowledged_at?: string
  acknowledged_by?: string
  created_at: string
  resolved_at?: string
  device?: Device
}

export interface AlertRule {
  id: number
  device_id: number
  parameter: string
  warning_low?: number
  warning_high?: number
  alarm_low?: number
  alarm_high?: number
  enabled: boolean
  created_at: string
  updated_at?: string
}

export interface Statistics {
  total_devices: number
  online_devices: number
  offline_devices: number
  active_alerts: int
  today_alerts: int
  avg_pressure: number
  total_flow: number
}

export interface AreaStatistics {
  area_id: number
  area_name: string
  total_devices: number
  online_devices: number
  offline_devices: number
  active_alerts: number
  pipelines_count: number
}

export interface User {
  id: number
  username: string
  email: string
  full_name?: string
  role: string
  is_active: boolean
  created_at: string
}

export interface Token {
  access_token: string
  token_type: string
}
