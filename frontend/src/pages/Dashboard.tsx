import { useState, useEffect } from 'react'
import { Row, Col, Table } from 'antd'
import ReactECharts from 'echarts-for-react'
import dayjs from 'dayjs'
import { statisticsApi, dataApi, areaApi, alertApi, deviceApi } from '@/services/api'
import type { Statistics, RealtimeData, AreaStatistics, Alert } from '@/types'
import { useNavigate } from 'react-router-dom'

export default function Dashboard() {
  const navigate = useNavigate()
  const [statistics, setStatistics] = useState<Statistics | null>(null)
  const [realtimeData, setRealtimeData] = useState<RealtimeData[]>([])
  const [areaStats, setAreaStats] = useState<AreaStatistics[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [currentTime, setCurrentTime] = useState(dayjs().format('YYYY-MM-DD HH:mm:ss'))

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(dayjs().format('YYYY-MM-DD HH:mm:ss'))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    loadData()
    const interval = setInterval(loadData, 5000)
    return () => clearInterval(interval)
  }, [])

  const loadData = async () => {
    try {
      const [stats, data, alerts] = await Promise.all([
        statisticsApi.getOverview(),
        dataApi.getRealtime(),
        alertApi.getAll({ status: 'active' }),
      ])
      setStatistics(stats)
      setRealtimeData(data)
      setAlerts(alerts.slice(0, 10))
    } catch (error) {
      console.error('加载数据失败:', error)
    }
  }

  useEffect(() => {
    const loadAreas = async () => {
      try {
        const areas = await areaApi.getAll()
        const stats = await Promise.all(
          areas.map((area) => areaApi.getStatistics(area.id))
        )
        setAreaStats(stats)
      } catch (error) {
        console.error('加载区域数据失败:', error)
      }
    }
    loadAreas()
  }, [])

  const pressureChartOption = {
    tooltip: {
      trigger: 'axis',
    },
    legend: {
      data: ['压力'],
      textStyle: { color: '#fff' },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: Array.from({ length: 24 }, (_, i) => `${i}:00`),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
      axisLabel: { color: '#8c8c8c' },
    },
    yAxis: {
      type: 'value',
      name: 'MPa',
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
      axisLabel: { color: '#8c8c8c' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    },
    series: [
      {
        name: '压力',
        type: 'line',
        smooth: true,
        data: Array.from({ length: 24 }, () => (0.3 + Math.random() * 0.3).toFixed(2)),
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(24, 144, 255, 0.5)' },
              { offset: 1, color: 'rgba(24, 144, 255, 0)' },
            ],
          },
        },
        lineStyle: { color: '#1890ff', width: 2 },
        itemStyle: { color: '#1890ff' },
      },
    ],
  }

  const flowChartOption = {
    tooltip: {
      trigger: 'axis',
    },
    legend: {
      data: ['瞬时流量'],
      textStyle: { color: '#fff' },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: Array.from({ length: 24 }, (_, i) => `${i}:00`),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
      axisLabel: { color: '#8c8c8c' },
    },
    yAxis: {
      type: 'value',
      name: 'm³/h',
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
      axisLabel: { color: '#8c8c8c' },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
    },
    series: [
      {
        name: '瞬时流量',
        type: 'line',
        smooth: true,
        data: Array.from({ length: 24 }, () => (30 + Math.random() * 40).toFixed(1)),
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(82, 196, 26, 0.5)' },
              { offset: 1, color: 'rgba(82, 196, 26, 0)' },
            ],
          },
        },
        lineStyle: { color: '#52c41a', width: 2 },
        itemStyle: { color: '#52c41a' },
      },
    ],
  }

  const pieChartOption = {
    tooltip: {
      trigger: 'item',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      textStyle: { color: '#fff' },
    },
    series: [
      {
        name: '设备状态',
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: 'rgba(0,0,0,0.3)',
          borderWidth: 2,
        },
        label: {
          show: false,
          position: 'center',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold',
            color: '#fff',
          },
        },
        labelLine: {
          show: false,
        },
        data: [
          { value: statistics?.online_devices || 0, name: '在线', itemStyle: { color: '#52c41a' } },
          { value: statistics?.offline_devices || 0, name: '离线', itemStyle: { color: '#f5222d' } },
        ],
      },
    ],
  }

  const deviceColumns = [
    {
      title: '设备名称',
      dataIndex: 'device_name',
      key: 'device_name',
      render: (text: string) => <span style={{ color: '#fff' }}>{text}</span>,
    },
    {
      title: '状态',
      dataIndex: 'is_online',
      key: 'is_online',
      render: (online: boolean) => (
        <span>
          <span className={`online-status ${online ? 'online' : 'offline'}`}></span>
          <span style={{ color: online ? '#52c41a' : '#f5222d' }}>
            {online ? '在线' : '离线'}
          </span>
        </span>
      ),
    },
    {
      title: '压力 (MPa)',
      dataIndex: 'pressure',
      key: 'pressure',
      render: (val: number) => <span style={{ color: '#1890ff' }}>{val?.toFixed(3) || '-'}</span>,
    },
    {
      title: '瞬时流量 (m³/h)',
      dataIndex: 'flow_rate',
      key: 'flow_rate',
      render: (val: number) => <span style={{ color: '#52c41a' }}>{val?.toFixed(1) || '-'}</span>,
    },
    {
      title: '温度 (℃)',
      dataIndex: 'temperature',
      key: 'temperature',
      render: (val: number) => <span style={{ color: '#faad14' }}>{val?.toFixed(1) || '-'}</span>,
    },
  ]

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <h1 className="dashboard-title">城市管网智能监测系统</h1>
        <div className="dashboard-time">{currentTime}</div>
      </div>

      <div style={{ padding: 24 }}>
        <Row gutter={[16, 16]}>
          <Col span={6}>
            <div className="stat-card">
              <div className="stat-value">{statistics?.total_devices || 0}</div>
              <div className="stat-label">设备总数</div>
            </div>
          </Col>
          <Col span={6}>
            <div className="stat-card online">
              <div className="stat-value">{statistics?.online_devices || 0}</div>
              <div className="stat-label">在线设备</div>
            </div>
          </Col>
          <Col span={6}>
            <div className="stat-card alert">
              <div className="stat-value">{statistics?.active_alerts || 0}</div>
              <div className="stat-label">活动告警</div>
            </div>
          </Col>
          <Col span={6}>
            <div className="stat-card pressure">
              <div className="stat-value">{statistics?.avg_pressure || 0}<span style={{ fontSize: 16, marginLeft: 4 }}>MPa</span></div>
              <div className="stat-label">平均压力</div>
            </div>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col span={16}>
            <div className="chart-container">
              <div className="chart-title">压力趋势</div>
              <ReactECharts option={pressureChartOption} style={{ height: 300 }} />
            </div>
          </Col>
          <Col span={8}>
            <div className="chart-container">
              <div className="chart-title">设备状态分布</div>
              <ReactECharts option={pieChartOption} style={{ height: 300 }} />
            </div>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col span={12}>
            <div className="chart-container">
              <div className="chart-title">流量趋势</div>
              <ReactECharts option={flowChartOption} style={{ height: 300 }} />
            </div>
          </Col>
          <Col span={12}>
            <div className="chart-container">
              <div className="chart-title">实时告警</div>
              <div style={{ maxHeight: 280, overflow: 'auto' }}>
                {alerts.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 40, color: '#8c8c8c' }}>
                    暂无告警信息
                  </div>
                ) : (
                  alerts.map((alert) => (
                    <div key={alert.id} className={`alert-item ${alert.level}`}>
                      <span className="alert-level">
                        {alert.level === 'alarm' ? '严重告警' : '预警'}
                      </span>
                      <div className="alert-message">{alert.message}</div>
                      <div className="alert-time">{dayjs(alert.created_at).format('MM-DD HH:mm:ss')}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col span={24}>
            <div className="chart-container">
              <div className="chart-title">区域概览</div>
              <Row gutter={[16, 16]}>
                {areaStats.map((area) => (
                  <Col span={6} key={area.area_id}>
                    <div className="area-card" onClick={() => navigate(`/area/${area.area_id}`)}>
                      <div className="area-name">{area.area_name}</div>
                      <div className="area-stats">
                        <div className="area-stat">
                          <div className="area-stat-value" style={{ color: '#1890ff' }}>
                            {area.total_devices}
                          </div>
                          <div className="area-stat-label">设备总数</div>
                        </div>
                        <div className="area-stat">
                          <div className="area-stat-value" style={{ color: '#52c41a' }}>
                            {area.online_devices}
                          </div>
                          <div className="area-stat-label">在线</div>
                        </div>
                        <div className="area-stat">
                          <div className="area-stat-value" style={{ color: '#faad14' }}>
                            {area.active_alerts}
                          </div>
                          <div className="area-stat-label">告警</div>
                        </div>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            </div>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col span={24}>
            <div className="device-table">
              <div className="chart-title">设备实时数据</div>
              <Table
                columns={deviceColumns}
                dataSource={realtimeData}
                rowKey="device_code"
                pagination={false}
              />
            </div>
          </Col>
        </Row>
      </div>
    </div>
  )
}
