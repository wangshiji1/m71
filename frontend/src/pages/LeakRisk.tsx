import { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Tag,
  Button,
  Space,
  Select,
  Row,
  Col,
  Statistic,
  Modal,
  Descriptions,
  Progress,
  Empty,
  message,
} from 'antd'
import ReactECharts from 'echarts-for-react'
import {
  WarningOutlined,
  AlertOutlined,
  SafetyOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  LineChartOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { leakRiskApi, deviceApi, areaApi, pipelineApi } from '@/services/api'
import type { LeakRiskResult, Device, Area, Pipeline } from '@/services/api'

const { Option } = Select

const riskLevelColors: Record<string, string> = {
  low: 'green',
  medium: 'gold',
  high: 'orange',
  critical: 'red',
}

const riskLevelText: Record<string, string> = {
  low: '低风险',
  medium: '中风险',
  high: '高风险',
  critical: '极高风险',
}

const riskLevelIcons: Record<string, React.ReactNode> = {
  low: <SafetyOutlined style={{ color: '#52c41a' }} />,
  medium: <WarningOutlined style={{ color: '#faad14' }} />,
  high: <AlertOutlined style={{ color: '#fa8c16' }} />,
  critical: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
}

export default function LeakRisk() {
  const [risks, setRisks] = useState<LeakRiskResult[]>([])
  const [loading, setLoading] = useState(false)
  const [areas, setAreas] = useState<Area[]>([])
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [selectedArea, setSelectedArea] = useState<number | undefined>()
  const [selectedPipeline, setSelectedPipeline] = useState<number | undefined>()
  const [selectedRiskLevel, setSelectedRiskLevel] = useState<string | undefined>()
  const [byLevel, setByLevel] = useState({ critical: 0, high: 0, medium: 0, low: 0 })
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [selectedRisk, setSelectedRisk] = useState<LeakRiskResult | null>(null)
  const [trendData, setTrendData] = useState<any>(null)
  const [trendLoading, setTrendLoading] = useState(false)

  useEffect(() => {
    loadAreas()
    loadDevices()
    loadRisks()
  }, [])

  useEffect(() => {
    if (selectedArea) {
      loadPipelines(selectedArea)
    } else {
      setPipelines([])
      setSelectedPipeline(undefined)
    }
  }, [selectedArea])

  const loadAreas = async () => {
    try {
      const data = await areaApi.getAll()
      setAreas(data)
    } catch (error) {
      console.error('加载区域失败:', error)
    }
  }

  const loadPipelines = async (areaId: number) => {
    try {
      const data = await pipelineApi.getAll(areaId)
      setPipelines(data)
    } catch (error) {
      console.error('加载管线失败:', error)
    }
  }

  const loadDevices = async () => {
    try {
      const data = await deviceApi.getAll()
      setDevices(data)
    } catch (error) {
      console.error('加载设备失败:', error)
    }
  }

  const loadRisks = async () => {
    setLoading(true)
    try {
      const data = await leakRiskApi.getAllRisks({
        area_id: selectedArea,
        pipeline_id: selectedPipeline,
        min_risk_level: selectedRiskLevel,
      })
      setRisks(data.data)
      setByLevel(data.by_level)
    } catch (error) {
      console.error('加载风险数据失败:', error)
      message.error('加载风险数据失败')
    } finally {
      setLoading(false)
    }
  }

  const handleViewDetail = async (risk: LeakRiskResult) => {
    setSelectedRisk(risk)
    setDetailModalVisible(true)
    await loadTrendData(risk.device_code)
  }

  const loadTrendData = async (deviceCode: string) => {
    setTrendLoading(true)
    try {
      const data = await leakRiskApi.getTrend(deviceCode, 24)
      setTrendData(data)
    } catch (error) {
      console.error('加载趋势数据失败:', error)
    } finally {
      setTrendLoading(false)
    }
  }

  const handleManualAnalyze = async (deviceCode: string) => {
    const device = devices.find((d) => d.device_code === deviceCode)
    if (!device) {
      message.error('未找到设备信息')
      return
    }
    try {
      const result = await leakRiskApi.analyze(
        deviceCode,
        device.last_pressure || 0,
        device.last_flow_rate || 0
      )
      message.success('分析完成')
      loadRisks()
      setSelectedRisk(result)
      setDetailModalVisible(true)
      await loadTrendData(deviceCode)
    } catch (error) {
      console.error('手动分析失败:', error)
      message.error('手动分析失败')
    }
  }

  const getDeviceName = (deviceCode: string) => {
    const device = devices.find((d) => d.device_code === deviceCode)
    return device?.name || deviceCode
  }

  const getTrendChartOption = () => {
    if (!trendData || !trendData.trend) return {}

    const times = trendData.trend.map((t: any) =>
      new Date(t.time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
    )
    const pressures = trendData.trend.map((t: any) => t.pressure)
    const flows = trendData.trend.map((t: any) => t.flow_rate)
    const riskScores = trendData.trend.map((t: any) => t.risk_score * 100)

    return {
      tooltip: {
        trigger: 'axis',
      },
      legend: {
        data: ['压力 (MPa)', '流量 (m³/h)', '风险评分 (%)'],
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
        data: times,
      },
      yAxis: [
        {
          type: 'value',
          name: '压力/流量',
          position: 'left',
        },
        {
          type: 'value',
          name: '风险评分',
          position: 'right',
          min: 0,
          max: 100,
        },
      ],
      series: [
        {
          name: '压力 (MPa)',
          type: 'line',
          data: pressures,
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { color: '#1890ff' },
          itemStyle: { color: '#1890ff' },
        },
        {
          name: '流量 (m³/h)',
          type: 'line',
          data: flows,
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { color: '#52c41a' },
          itemStyle: { color: '#52c41a' },
        },
        {
          name: '风险评分 (%)',
          type: 'line',
          data: riskScores,
          smooth: true,
          yAxisIndex: 1,
          lineStyle: { color: '#ff4d4f', type: 'dashed' },
          itemStyle: { color: '#ff4d4f' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(255, 77, 79, 0.3)' },
                { offset: 1, color: 'rgba(255, 77, 79, 0.05)' },
              ],
            },
          },
        },
      ],
    }
  }

  const columns: ColumnsType<LeakRiskResult> = [
    {
      title: '设备编码',
      dataIndex: 'device_code',
      key: 'device_code',
      render: (text) => <code>{text}</code>,
    },
    {
      title: '设备名称',
      dataIndex: 'device_name',
      key: 'device_name',
      render: (_, record) => getDeviceName(record.device_code),
    },
    {
      title: '风险等级',
      dataIndex: 'risk_level',
      key: 'risk_level',
      render: (level) => (
        <Tag color={riskLevelColors[level]} icon={riskLevelIcons[level]}>
          {riskLevelText[level]}
        </Tag>
      ),
      sorter: (a, b) => {
        const order = { critical: 4, high: 3, medium: 2, low: 1 }
        return order[b.risk_level] - order[a.risk_level]
      },
    },
    {
      title: '风险评分',
      dataIndex: 'risk_score',
      key: 'risk_score',
      render: (score) => (
        <Progress
          percent={Math.round(score * 100)}
          size="small"
          strokeColor={{
            '0%': '#52c41a',
            '50%': '#faad14',
            '100%': '#ff4d4f',
          }}
        />
      ),
      sorter: (a, b) => a.risk_score - b.risk_score,
    },
    {
      title: '关键指标',
      key: 'metrics',
      render: (_, record) => (
        <Space size="middle">
          <span>压力降: <b>{(record.metrics.pressure_drop * 100).toFixed(1)}%</b></span>
          <span>流量升: <b>{(record.metrics.flow_increase * 100).toFixed(1)}%</b></span>
        </Space>
      ),
    },
    {
      title: '分析时间',
      dataIndex: 'analysis_time',
      key: 'analysis_time',
      render: (text) => new Date(text).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<LineChartOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => handleManualAnalyze(record.device_code)}
          >
            重新分析
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="极高风险"
              value={byLevel.critical}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="高风险"
              value={byLevel.high}
              valueStyle={{ color: '#fa8c16' }}
              prefix={<AlertOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="中风险"
              value={byLevel.medium}
              valueStyle={{ color: '#faad14' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="低风险"
              value={byLevel.low}
              valueStyle={{ color: '#52c41a' }}
              prefix={<SafetyOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="泄漏风险监测"
        extra={
          <Space>
            <Select
              placeholder="选择区域"
              style={{ width: 150 }}
              allowClear
              value={selectedArea}
              onChange={setSelectedArea}
            >
              {areas.map((area) => (
                <Option key={area.id} value={area.id}>
                  {area.name}
                </Option>
              ))}
            </Select>
            <Select
              placeholder="选择管线"
              style={{ width: 150 }}
              allowClear
              value={selectedPipeline}
              onChange={setSelectedPipeline}
              disabled={!selectedArea}
            >
              {pipelines.map((pipeline) => (
                <Option key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </Option>
              ))}
            </Select>
            <Select
              placeholder="风险等级"
              style={{ width: 120 }}
              allowClear
              value={selectedRiskLevel}
              onChange={setSelectedRiskLevel}
            >
              <Option value="critical">极高风险</Option>
              <Option value="high">高风险</Option>
              <Option value="medium">中风险</Option>
              <Option value="low">低风险</Option>
            </Select>
            <Button type="primary" icon={<ReloadOutlined />} onClick={loadRisks}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={risks}
          rowKey="device_code"
          loading={loading}
          locale={{ emptyText: <Empty description="暂无风险数据" /> }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      <Modal
        title={
          <Space>
            {selectedRisk && riskLevelIcons[selectedRisk.risk_level]}
            泄漏风险详情 - {selectedRisk && getDeviceName(selectedRisk.device_code)}
          </Space>
        }
        open={detailModalVisible}
        width={900}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {selectedRisk && (
          <>
            <Descriptions bordered column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="设备编码">
                <code>{selectedRisk.device_code}</code>
              </Descriptions.Item>
              <Descriptions.Item label="风险等级">
                <Tag color={riskLevelColors[selectedRisk.risk_level]}>
                  {riskLevelText[selectedRisk.risk_level]}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="风险评分" span={2}>
                <Progress
                  percent={Math.round(selectedRisk.risk_score * 100)}
                  strokeColor={{
                    '0%': '#52c41a',
                    '50%': '#faad14',
                    '100%': '#ff4d4f',
                  }}
                />
              </Descriptions.Item>
              <Descriptions.Item label="压力下降">
                {(selectedRisk.metrics.pressure_drop * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="流量上升">
                {(selectedRisk.metrics.flow_increase * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="压力趋势">
                {(selectedRisk.metrics.pressure_trend * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="流量趋势">
                {(selectedRisk.metrics.flow_trend * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="压力波动">
                {(selectedRisk.metrics.pressure_volatility * 100).toFixed(2)}%
              </Descriptions.Item>
              <Descriptions.Item label="负压波检测">
                {selectedRisk.metrics.negative_wave > 0 ? (
                  <Tag color="red">检测到</Tag>
                ) : (
                  <Tag color="green">未检测到</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="分析时间" span={2}>
                {new Date(selectedRisk.analysis_time).toLocaleString('zh-CN')}
              </Descriptions.Item>
            </Descriptions>

            <Card
              title="风险因子分析"
              size="small"
              style={{ marginBottom: 16 }}
            >
              {selectedRisk.risk_factors.map((factor, index) => (
                <div key={index} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span>
                      <b>{factor.type}</b>: {factor.description}
                    </span>
                    <span>{(factor.score * 100).toFixed(0)}%</span>
                  </div>
                  <Progress
                    percent={Math.round(factor.score * 100)}
                    size="small"
                    showInfo={false}
                    strokeColor={factor.score > 0.5 ? '#ff4d4f' : factor.score > 0.25 ? '#faad14' : '#52c41a'}
                  />
                </div>
              ))}
            </Card>

            <Card
              title="24小时趋势图"
              size="small"
              loading={trendLoading}
            >
              {trendData && trendData.trend ? (
                <ReactECharts
                  option={getTrendChartOption()}
                  style={{ height: 300 }}
                  notMerge
                  lazyUpdate
                />
              ) : (
                <Empty description="暂无趋势数据" />
              )}
            </Card>
          </>
        )}
      </Modal>
    </div>
  )
}
