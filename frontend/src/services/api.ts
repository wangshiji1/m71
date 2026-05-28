import axios from 'axios'
import type {
  Area,
  Pipeline,
  Device,
  RealtimeData,
  HistoryData,
  Alert,
  AlertRule,
  Statistics,
  AreaStatistics,
  User,
  Token,
} from '@/types'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (username: string, password: string): Promise<Token> => {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    return axios.post('/token', formData).then((res) => res.data)
  },
  getCurrentUser: (): Promise<User> => api.get('/users/me').then((res) => res.data),
}

export const statisticsApi = {
  getOverview: (): Promise<Statistics> =>
    api.get('/statistics').then((res) => res.data),
}

export const areaApi = {
  getAll: (): Promise<Area[]> => api.get('/areas').then((res) => res.data),
  getById: (id: number): Promise<Area> => api.get(`/areas/${id}`).then((res) => res.data),
  create: (data: Partial<Area>): Promise<Area> => api.post('/areas', data).then((res) => res.data),
  update: (id: number, data: Partial<Area>): Promise<Area> =>
    api.put(`/areas/${id}`, data).then((res) => res.data),
  delete: (id: number) => api.delete(`/areas/${id}`),
  getStatistics: (id: number): Promise<AreaStatistics> =>
    api.get(`/areas/${id}/statistics`).then((res) => res.data),
}

export const pipelineApi = {
  getAll: (areaId?: number): Promise<Pipeline[]> =>
    api.get('/pipelines', { params: { area_id: areaId } }).then((res) => res.data),
  getById: (id: number): Promise<Pipeline> =>
    api.get(`/pipelines/${id}`).then((res) => res.data),
  getDevices: (id: number): Promise<Device[]> =>
    api.get(`/pipelines/${id}/devices`).then((res) => res.data),
  create: (data: Partial<Pipeline>): Promise<Pipeline> =>
    api.post('/pipelines', data).then((res) => res.data),
  update: (id: number, data: Partial<Pipeline>): Promise<Pipeline> =>
    api.put(`/pipelines/${id}`, data).then((res) => res.data),
  delete: (id: number) => api.delete(`/pipelines/${id}`),
}

export const deviceApi = {
  getAll: (params?: {
    area_id?: number
    pipeline_id?: number
    is_online?: boolean
  }): Promise<Device[]> => api.get('/devices', { params }).then((res) => res.data),
  getById: (id: number): Promise<Device> => api.get(`/devices/${id}`).then((res) => res.data),
  getByCode: (code: string): Promise<Device> =>
    api.get(`/devices/code/${code}`).then((res) => res.data),
  create: (data: Partial<Device>): Promise<Device> =>
    api.post('/devices', data).then((res) => res.data),
  update: (id: number, data: Partial<Device>): Promise<Device> =>
    api.put(`/devices/${id}`, data).then((res) => res.data),
  delete: (id: number) => api.delete(`/devices/${id}`),
  heartbeat: (id: number) => api.post(`/devices/${id}/heartbeat`),
}

export const dataApi = {
  ingest: (data: any) => api.post('/data/ingest', data),
  getRealtime: (params?: {
    device_code?: string
    area_id?: number
    pipeline_id?: number
  }): Promise<RealtimeData[]> =>
    api.get('/data/realtime', { params }).then((res) => res.data),
  getHistory: (params: {
    device_code: string
    start?: string
    end?: string
    window?: string
  }): Promise<HistoryData[]> =>
    api.get('/data/history', { params }).then((res) => res.data),
  getStatistics: (params?: {
    device_code?: string
    area_id?: number
    period?: string
  }): Promise<Record<string, number>> =>
    api.get('/data/statistics', { params }).then((res) => res.data),
}

export const alertApi = {
  getAll: (params?: {
    status?: string
    level?: string
    device_id?: number
  }): Promise<Alert[]> => api.get('/alerts', { params }).then((res) => res.data),
  getById: (id: number): Promise<Alert> => api.get(`/alerts/${id}`).then((res) => res.data),
  acknowledge: (id: number, acknowledged_by: string): Promise<Alert> =>
    api.post(`/alerts/${id}/acknowledge`, { acknowledged_by }).then((res) => res.data),
  resolve: (id: number): Promise<Alert> =>
    api.post(`/alerts/${id}/resolve`).then((res) => res.data),
  getRules: (deviceId?: number): Promise<AlertRule[]> =>
    api.get('/alerts/rules', { params: { device_id: deviceId } }).then((res) => res.data),
  createRule: (data: Partial<AlertRule>): Promise<AlertRule> =>
    api.post('/alerts/rules', data).then((res) => res.data),
  updateRule: (id: number, data: Partial<AlertRule>): Promise<AlertRule> =>
    api.put(`/alerts/rules/${id}`, data).then((res) => res.data),
  deleteRule: (id: number) => api.delete(`/alerts/rules/${id}`),
}

export interface DeviceConfigResponse {
  device_id: number
  device_code: string
  protocol_version: string
  config_version: number
  last_config_sync?: string
  config: Record<string, any>
  supported_parameters: string[]
}

export interface ConfigCommand {
  id: number
  device_id: number
  command_type: string
  config_data: Record<string, any>
  status: 'pending' | 'success' | 'failed' | 'retrying'
  retry_count: number
  max_retries: number
  issued_at: string
  executed_at?: string
  response?: Record<string, any>
  error_message?: string
}

export interface AdaptPreviewResponse {
  valid: boolean
  message: string
  original_config?: Record<string, any>
  adapted_config?: Record<string, any>
}

export const deviceConfigApi = {
  getConfig: (deviceId: number): Promise<DeviceConfigResponse> =>
    api.get(`/device-config/${deviceId}/config`).then((res) => res.data),
  
  setConfig: (deviceId: number, configData: Record<string, any>) =>
    api.post(`/device-config/${deviceId}/config`, configData).then((res) => res.data),
  
  getCommands: (deviceId: number, params?: { status?: string; limit?: number }): Promise<ConfigCommand[]> =>
    api.get(`/device-config/${deviceId}/commands`, { params }).then((res) => res.data),
  
  acknowledgeCommand: (commandId: number, responseData: { success: boolean; error?: string }) =>
    api.post(`/device-config/commands/${commandId}/ack`, responseData).then((res) => res.data),
  
  retryCommand: (commandId: number) =>
    api.post(`/device-config/commands/${commandId}/retry`).then((res) => res.data),
  
  getSupportedParameters: (protocolVersion: string): Promise<{ protocol_version: string; supported_parameters: string[] }> =>
    api.get('/device-config/adapter/supported-parameters', { params: { protocol_version: protocolVersion } }).then((res) => res.data),
  
  previewAdapt: (protocolVersion: string, configData: Record<string, any>): Promise<AdaptPreviewResponse> =>
    api.post('/device-config/adapter/preview', { protocol_version: protocolVersion, config_data: configData }).then((res) => res.data),
}

export interface LeakRiskFactor {
  type: string
  description: string
  score: number
}

export interface LeakRiskMetrics {
  pressure_drop: number
  flow_increase: number
  pressure_trend: number
  flow_trend: number
  pressure_volatility: number
  negative_wave: number
}

export interface LeakRiskResult {
  device_code: string
  device_name?: string
  risk_score: number
  risk_level: 'low' | 'medium' | 'high' | 'critical'
  risk_factors: LeakRiskFactor[]
  analysis_time: string
  metrics: LeakRiskMetrics
}

export interface LeakRiskListResponse {
  total: number
  by_level: {
    critical: number
    high: number
    medium: number
    low: number
  }
  data: LeakRiskResult[]
}

export const leakRiskApi = {
  getDeviceRisk: (deviceCode: string): Promise<LeakRiskResult> =>
    api.get(`/leak-risk/${deviceCode}`).then((res) => res.data),
  
  getAllRisks: (params?: {
    area_id?: number
    pipeline_id?: number
    min_risk_level?: string
  }): Promise<LeakRiskListResponse> =>
    api.get('/leak-risk', { params }).then((res) => res.data),
  
  analyze: (deviceCode: string, pressure: number, flowRate: number): Promise<LeakRiskResult> =>
    api.post(`/leak-risk/analyze/${deviceCode}`, null, { params: { pressure, flow_rate: flowRate } }).then((res) => res.data),
  
  getTrend: (deviceCode: string, hours?: number): Promise<{
    device_code: string
    device_name: string
    current_risk: LeakRiskResult | null
    trend: Array<{
      time: string
      pressure: number
      flow_rate: number
      risk_score: number
      risk_level: string
    }>
  }> => api.get(`/leak-risk/trend/${deviceCode}`, { params: { hours } }).then((res) => res.data),
}

export interface StatisticsReport {
  id: number
  report_type: string
  period: 'daily' | 'weekly' | 'monthly'
  start_date: string
  end_date: string
  area_id?: number
  pipeline_id?: number
  device_count: number
  online_rate: number
  total_flow: number
  avg_pressure: number
  avg_temperature: number
  max_pressure: number
  min_pressure: number
  alert_count: number
  data_completeness: number
  summary: string
  report_data: Record<string, any>
  generated_by: string
  generated_at: string
}

export const statisticsApi = {
  generate: (period: 'daily' | 'weekly' | 'monthly', params?: {
    area_id?: number
    pipeline_id?: number
  }): Promise<StatisticsReport> =>
    api.post('/statistics-report/generate', null, { params: { period, ...params } }).then((res) => res.data),
  
  getReports: (params?: {
    period?: string
    area_id?: number
    pipeline_id?: number
    start_date?: string
    end_date?: string
    skip?: number
    limit?: number
  }): Promise<{ total: number; data: StatisticsReport[] }> =>
    api.get('/statistics-report', { params }).then((res) => res.data),
  
  getReportDetail: (reportId: number): Promise<StatisticsReport> =>
    api.get(`/statistics-report/${reportId}`).then((res) => res.data),
  
  getSummary: (period: 'daily' | 'weekly' | 'monthly', params?: {
    area_id?: number
    pipeline_id?: number
  }): Promise<Record<string, any>> =>
    api.get(`/statistics-report/summary/${period}`, { params }).then((res) => res.data),
}

export interface WorkOrder {
  id: number
  order_no: string
  title: string
  description: string
  type: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled'
  device_id?: number
  device_name?: string
  alert_id?: number
  alert_info?: {
    id: number
    level: string
    message: string
    parameter: string
    value: number
    threshold: number
  }
  area_id?: number
  area_name?: string
  assigned_to?: string
  created_by: string
  created_at: string
  started_at?: string
  completed_at?: string
  deadline: string
  resolution?: string
  remarks?: string
  images?: string[]
}

export const workOrderApi = {
  getOrders: (params?: {
    status?: string
    priority?: string
    type?: string
    area_id?: number
    assigned_to?: string
    skip?: number
    limit?: number
  }): Promise<{ total: number; data: WorkOrder[] }> =>
    api.get('/work-orders', { params }).then((res) => res.data),
  
  getOrderDetail: (orderId: number): Promise<WorkOrder> =>
    api.get(`/work-orders/${orderId}`).then((res) => res.data),
  
  createOrder: (data: {
    title: string
    description?: string
    type?: string
    priority?: string
    status?: string
    device_id?: number
    alert_id?: number
    area_id?: number
    assigned_to?: string
    created_by?: string
    deadline_days?: number
    remarks?: string
    images?: string[]
  }) => api.post('/work-orders', data).then((res) => res.data),
  
  createOrderFromAlert: (alertId: number, data?: {
    title?: string
    status?: string
    assigned_to?: string
    created_by?: string
  }) => api.post(`/work-orders/from-alert/${alertId}`, data).then((res) => res.data),
  
  updateStatus: (orderId: number, data: {
    status: string
    assigned_to?: string
    resolution?: string
    remarks?: string
  }) => api.put(`/work-orders/${orderId}/status`, data).then((res) => res.data),
  
  updateOrder: (orderId: number, data: Partial<WorkOrder>) =>
    api.put(`/work-orders/${orderId}`, data).then((res) => res.data),
  
  getStatistics: (): Promise<{
    by_status: Record<string, number>
    by_priority: Record<string, number>
    today_created: number
    overdue: number
  }> => api.get('/work-orders/statistics/summary').then((res) => res.data),
}

export default api
