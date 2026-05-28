import { useState, useEffect, useCallback } from 'react'
import { Row, Col, Card, Select, Tabs, Spin, Empty } from 'antd'
import ReactECharts from 'echarts-for-react'
import { useParams } from 'react-router-dom'
import { areaApi, pipelineApi, deviceApi, dataApi, alertApi } from '@/services/api'
import { useDataCache } from '@/hooks/useDataCache'
import VirtualTable from '@/components/VirtualTable'
import type { Device, RealtimeData, Alert, HistoryData } from '@/types'
import type { ColumnType } from 'antd/es/table'

const { Option } = Select
const { TabPane } = Tabs

export default function AreaDetail() {
  const { id } = useParams<{ id: string }>()
  const [selectedArea, setSelectedArea] = useState<number | null>(id ? parseInt(id) : null)
  const [selectedPipeline, setSelectedPipeline] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)

  const { get: cacheGet, set: cacheSet, invalidate: cacheInvalidate } = useDataCache<
    Device[] | RealtimeData[] | Alert[]
  >({
    maxAge: 30 * 1000,
    maxSize: 50,
  })

  const [areas, setAreas] = useState<any[]>([])
  const [pipelines, setPipelines] = useState<any[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [realtimeData, setRealtimeData] = useState<RealtimeData[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [historyData, setHistoryData] = useState<HistoryData[]>([])
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null)

  useEffect(() => {
    const loadAreas = async () => {
      const cacheKey = 'areas'
      const cached = cacheGet(cacheKey)
      if (cached) {
        setAreas(cached as any[])
        return
      }
      const data = await areaApi.getAll()
      cacheSet(cacheKey, data)
      setAreas(data)
    }
    loadAreas()
  }, [cacheGet, cacheSet])

  useEffect(() => {
    cacheInvalidate('pipelines')
    cacheInvalidate('devices')
    cacheInvalidate('realtime')
    cacheInvalidate('alerts')
  }, [selectedArea, selectedPipeline, cacheInvalidate])

  useEffect(() => {
    if (!selectedArea) {
      setPipelines([])
      return
    }
    const loadPipelines = async () => {
      const cacheKey = `pipelines_${selectedArea}`
      const cached = cacheGet(cacheKey)
      if (cached) {
        setPipelines(cached as any[])
        return
      }
      setLoading(true)
      const data = await pipelineApi.getAll(selectedArea)
      cacheSet(cacheKey, data)
      setPipelines(data)
      setLoading(false)
    }
    loadPipelines()
  }, [selectedArea, cacheGet, cacheSet])

  useEffect(() => {
    const loadDevices = async () => {
      const params: any = {}
      if (selectedArea) params.area_id = selectedArea
      if (selectedPipeline) params.pipeline_id = selectedPipeline

      const cacheKey = `devices_${JSON.stringify(params)}`
      const cached = cacheGet(cacheKey)
      if (cached) {
        setDevices(cached as Device[])
        return
      }

      setLoading(true)
      const data = await deviceApi.getAll(params)
      cacheSet(cacheKey, data)
      setDevices(data)
      setLoading(false)
    }
    loadDevices()
  }, [selectedArea, selectedPipeline, cacheGet, cacheSet])

  useEffect(() => {
    const loadRealtimeData = async () => {
      const params: any = {}
      if (selectedArea) params.area_id = selectedArea
      if (selectedPipeline) params.pipeline_id = selectedPipeline

      const cacheKey = `realtime_${JSON.stringify(params)}`
      const cached = cacheGet(cacheKey)
      if (cached) {
        setRealtimeData(cached as RealtimeData[])
        return
      }

      const data = await dataApi.getRealtime(params)
      cacheSet(cacheKey, data)
      setRealtimeData(data)
    }
    loadRealtimeData()

    const interval = setInterval(loadRealtimeData, 10000)
    return () => clearInterval(interval)
  }, [selectedArea, selectedPipeline, cacheGet, cacheSet])

  useEffect(() => {
    const loadAlerts = async () => {
      const data = await alertApi.getAll({ status: 'active' })
      if (selectedArea) {
        const params: any = { area_id: selectedArea }
        const cacheKey = `devices_${JSON.stringify(params)}`
        const areaDevices = cacheGet(cacheKey) as Device[] | null
        if (areaDevices) {
          const deviceIds = new Set(areaDevices.map((d) => d.id))
          setAlerts(data.filter((a) => deviceIds.has(a.device_id)))
          return
        }
      }
      setAlerts(data)
    }
    loadAlerts()
  }, [selectedArea, cacheGet])

  const loadHistoryData = useCallback(
    async (deviceCode: string) => {
      setHistoryLoading(true)
      try {
        const cacheKey = `history_${deviceCode}`
        const cached = cacheGet(cacheKey) as HistoryData[] | null
        if (cached && cached.length > 0) {
          setHistoryData(cached)
          setHistoryLoading(false)
          return
        }

        const data = await dataApi.getHistory({
          device_code: deviceCode,
          start: '-12h',
        })
        if (data && data.length > 0) {
          cacheSet(cacheKey, data)
          setHistoryData(data)
        }
      } catch (error) {
        console.error('加载历史数据失败:', error)
      }
      setHistoryLoading(false)
    },
    [cacheGet, cacheSet]
  )

  const getHistoryChartOption = () => {
    if (historyData.length === 0) {
      return {
        tooltip: { trigger: 'axis' },
        legend: { data: ['压力', '瞬时流量'] },
        xAxis: { type: 'category', data: [] },
        yAxis: [
          { type: 'value', name: '压力(MPa)' },
          { type: 'value', name: '流量(m³/h)' },
        ],
        series: [
          { name: '压力', type: 'line', data: [] },
          { name: '瞬时流量', type: 'line', yAxisIndex: 1, data: [] },
        ],
      }
    }

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['压力', '瞬时流量'] },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: historyData.slice(-50).map((d) => {
          const date = new Date(d.timestamp)
          return `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`
        }),
      },
      yAxis: [
        { type: 'value', name: '压力(MPa)' },
        { type: 'value', name: '流量(m³/h)' },
      ],
      series: [
        {
          name: '压力',
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: historyData.slice(-50).map((d) => d.pressure?.toFixed(3)),
          lineStyle: { width: 2 },
        },
        {
          name: '瞬时流量',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          showSymbol: false,
          data: historyData.slice(-50).map((d) => d.flow_rate?.toFixed(1)),
          lineStyle: { width: 2 },
        },
      ],
    }
  }

  const deviceColumns: ColumnType<RealtimeData>[] = [
    {
      title: '设备编码',
      dataIndex: 'device_code',
      key: 'device_code',
      width: 120,
      fixed: 'left',
    },
    {
      title: '设备名称',
      dataIndex: 'device_name',
      key: 'device_name',
      width: 180,
    },
    {
      title: '状态',
      dataIndex: 'is_online',
      key: 'is_online',
      width: 100,
      render: (online: boolean) => (
        <span style={{ color: online ? '#52c41a' : '#f5222d' }}>
          {online ? '在线' : '离线'}
        </span>
      ),
    },
    {
      title: '压力 (MPa)',
      dataIndex: 'pressure',
      key: 'pressure',
      width: 120,
      render: (val: number) => val?.toFixed(3) || '-',
    },
    {
      title: '瞬时流量 (m³/h)',
      dataIndex: 'flow_rate',
      key: 'flow_rate',
      width: 140,
      render: (val: number) => val?.toFixed(1) || '-',
    },
    {
      title: '累计流量 (m³)',
      dataIndex: 'cumulative_flow',
      key: 'cumulative_flow',
      width: 140,
      render: (val: number) => val?.toFixed(2) || '-',
    },
    {
      title: '温度 (℃)',
      dataIndex: 'temperature',
      key: 'temperature',
      width: 110,
      render: (val: number) => val?.toFixed(1) || '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <a
          onClick={() => {
            setSelectedDevice(record.device_code)
            loadHistoryData(record.device_code)
          }}
        >
          查看历史
        </a>
      ),
    },
  ]

  const alertColumns: ColumnType<Alert>[] = [
    {
      title: '告警级别',
      dataIndex: 'level',
      key: 'level',
      width: 100,
      render: (level: string) => (
        <span style={{ color: level === 'alarm' ? '#f5222d' : '#faad14' }}>
          {level === 'alarm' ? '严重告警' : '预警'}
        </span>
      ),
    },
    {
      title: '设备',
      dataIndex: 'device_id',
      key: 'device_id',
      width: 150,
      render: (id: number) => {
        const device = devices.find((d) => d.id === id)
        return device?.name || '-'
      },
    },
    {
      title: '参数',
      dataIndex: 'parameter',
      key: 'parameter',
      width: 100,
    },
    {
      title: '当前值',
      dataIndex: 'value',
      key: 'value',
      width: 100,
    },
    {
      title: '阈值',
      dataIndex: 'threshold',
      key: 'threshold',
      width: 100,
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
      ellipsis: true,
    },
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (time: string) => new Date(time).toLocaleString(),
    },
  ]

  return (
    <Spin spinning={loading}>
      <Card title="筛选条件" style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={8}>
            <label>选择区域：</label>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              placeholder="请选择区域"
              value={selectedArea}
              onChange={setSelectedArea}
              allowClear
              showSearch
              optionFilterProp="children"
            >
              {areas.map((area) => (
                <Option key={area.id} value={area.id}>
                  {area.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <label>选择管线：</label>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              placeholder="请选择管线"
              value={selectedPipeline}
              onChange={setSelectedPipeline}
              allowClear
              disabled={!selectedArea}
              showSearch
              optionFilterProp="children"
            >
              {pipelines.map((pipe) => (
                <Option key={pipe.id} value={pipe.id}>
                  {pipe.name}
                </Option>
              ))}
            </Select>
          </Col>
          {selectedDevice && (
            <Col span={8}>
              <label>当前查看：</label>
              <div style={{ marginTop: 8, color: '#1890ff', fontWeight: 'bold' }}>
                {selectedDevice}
              </div>
            </Col>
          )}
        </Row>
      </Card>

      <Card title="数据概览" style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={6}>
            <div style={{ textAlign: 'center', padding: 20, background: '#f0f5ff', borderRadius: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 'bold', color: '#1890ff' }}>{devices.length}</div>
              <div style={{ color: '#8c8c8c' }}>设备总数</div>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center', padding: 20, background: '#f6ffed', borderRadius: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 'bold', color: '#52c41a' }}>
                {devices.filter((d) => d.is_online).length}
              </div>
              <div style={{ color: '#8c8c8c' }}>在线设备</div>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center', padding: 20, background: '#fffbe6', borderRadius: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 'bold', color: '#faad14' }}>{alerts.length}</div>
              <div style={{ color: '#8c8c8c' }}>活动告警</div>
            </div>
          </Col>
          <Col span={6}>
            <div style={{ textAlign: 'center', padding: 20, background: '#e6f7ff', borderRadius: 8 }}>
              <div style={{ fontSize: 32, fontWeight: 'bold', color: '#1890ff' }}>
                {realtimeData.length > 0
                  ? (realtimeData.reduce((sum, d) => sum + (d.pressure || 0), 0) / realtimeData.length).toFixed(3)
                  : '-'}
              </div>
              <div style={{ color: '#8c8c8c' }}>平均压力 (MPa)</div>
            </div>
          </Col>
        </Row>
      </Card>

      <Tabs defaultActiveKey="1">
        <TabPane tab="历史趋势" key="1">
          <Card>
            <Spin spinning={historyLoading}>
              {selectedDevice ? (
                <ReactECharts option={getHistoryChartOption()} style={{ height: 400 }} />
              ) : (
                <Empty
                  description="请在设备列表中点击「查看历史」选择设备"
                  style={{ padding: '60px 0' }}
                />
              )}
            </Spin>
          </Card>
        </TabPane>
        <TabPane tab="设备列表" key="2">
          <VirtualTable<RealtimeData>
            data={realtimeData}
            columns={deviceColumns}
            rowKey="device_code"
            pageSize={20}
            height={450}
          />
        </TabPane>
        <TabPane tab="告警信息" key="3">
          <VirtualTable<Alert>
            data={alerts}
            columns={alertColumns}
            rowKey="id"
            pageSize={20}
            height={450}
          />
        </TabPane>
      </Tabs>
    </Spin>
  )
}
