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
  Empty,
  message,
  DatePicker,
  Tabs,
  Progress,
  Alert,
} from 'antd'
import ReactECharts from 'echarts-for-react'
import {
  FileTextOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  EyeOutlined,
  CalendarOutlined,
  LineChartOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  AlertOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { statisticsApi, areaApi, pipelineApi } from '@/services/api'
import type { StatisticsReport, Area, Pipeline } from '@/services/api'

const { Option } = Select
const { RangePicker } = DatePicker

const periodLabels: Record<string, string> = {
  daily: '日报',
  weekly: '周报',
  monthly: '月报',
}

const periodColors: Record<string, string> = {
  daily: 'blue',
  weekly: 'green',
  monthly: 'purple',
}

export default function StatisticsReportPage() {
  const [reports, setReports] = useState<StatisticsReport[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [areas, setAreas] = useState<Area[]>([])
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [selectedArea, setSelectedArea] = useState<number | undefined>()
  const [selectedPipeline, setSelectedPipeline] = useState<number | undefined>()
  const [selectedPeriod, setSelectedPeriod] = useState<string | undefined>()
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [selectedReport, setSelectedReport] = useState<StatisticsReport | null>(null)
  const [generatePeriod, setGeneratePeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [generateArea, setGenerateArea] = useState<number | undefined>()
  const [generatePipeline, setGeneratePipeline] = useState<number | undefined>()
  const [summaryData, setSummaryData] = useState<any>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('list')

  useEffect(() => {
    loadAreas()
    loadReports()
  }, [])

  useEffect(() => {
    if (selectedArea) {
      loadPipelines(selectedArea)
    } else {
      setPipelines([])
      setSelectedPipeline(undefined)
    }
  }, [selectedArea])

  useEffect(() => {
    if (generateArea) {
      loadPipelinesForGenerate(generateArea)
    }
  }, [generateArea])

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

  const loadPipelinesForGenerate = async (areaId: number) => {
    try {
      const data = await pipelineApi.getAll(areaId)
      setPipelines(data)
    } catch (error) {
      console.error('加载管线失败:', error)
    }
  }

  const loadReports = async () => {
    setLoading(true)
    try {
      const params: any = {
        skip: 0,
        limit: 50,
      }
      if (selectedPeriod) params.period = selectedPeriod
      if (selectedArea) params.area_id = selectedArea
      if (selectedPipeline) params.pipeline_id = selectedPipeline
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.start_date = dateRange[0].format('YYYY-MM-DD')
        params.end_date = dateRange[1].format('YYYY-MM-DD')
      }

      const data = await statisticsApi.getReports(params)
      setReports(data.data)
    } catch (error) {
      console.error('加载报表失败:', error)
      message.error('加载报表失败')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateReport = async () => {
    setGenerating(true)
    try {
      const result = await statisticsApi.generate(generatePeriod, {
        area_id: generateArea,
        pipeline_id: generatePipeline,
      })
      message.success('报表生成成功')
      setSelectedReport(result)
      setDetailModalVisible(true)
      loadReports()
    } catch (error) {
      console.error('生成报表失败:', error)
      message.error('生成报表失败')
    } finally {
      setGenerating(false)
    }
  }

  const handleViewDetail = async (report: StatisticsReport) => {
    setSelectedReport(report)
    setDetailModalVisible(true)
  }

  const loadSummary = async (period: 'daily' | 'weekly' | 'monthly') => {
    setSummaryLoading(true)
    try {
      const data = await statisticsApi.getSummary(period)
      setSummaryData(data)
    } catch (error) {
      console.error('加载汇总数据失败:', error)
    } finally {
      setSummaryLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'summary') {
      loadSummary('daily')
    }
  }, [activeTab])

  const getTrendChartOption = () => {
    if (!summaryData) return {}

    return {
      tooltip: {
        trigger: 'axis',
      },
      legend: {
        data: ['压力趋势', '流量趋势'],
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: Array.from({ length: 24 }, (_, i) => `${i}:00`),
      },
      yAxis: {
        type: 'value',
      },
      series: [
        {
          name: '压力趋势',
          type: 'line',
          smooth: true,
          data: Array.from({ length: 24 }, () => 0.4 + Math.random() * 0.2),
          areaStyle: {
            color: 'rgba(24, 144, 255, 0.2)',
          },
          lineStyle: { color: '#1890ff' },
        },
        {
          name: '流量趋势',
          type: 'line',
          smooth: true,
          data: Array.from({ length: 24 }, () => 50 + Math.random() * 30),
          areaStyle: {
            color: 'rgba(82, 196, 26, 0.2)',
          },
          lineStyle: { color: '#52c41a' },
        },
      ],
    }
  }

  const columns: ColumnsType<StatisticsReport> = [
    {
      title: '报表ID',
      dataIndex: 'id',
      key: 'id',
      width: 80,
    },
    {
      title: '周期类型',
      dataIndex: 'period',
      key: 'period',
      render: (period) => (
        <Tag color={periodColors[period]} icon={<CalendarOutlined />}>
          {periodLabels[period]}
        </Tag>
      ),
      filters: [
        { text: '日报', value: 'daily' },
        { text: '周报', value: 'weekly' },
        { text: '月报', value: 'monthly' },
      ],
      onFilter: (value, record) => record.period === value,
    },
    {
      title: '统计范围',
      key: 'range',
      render: (_, record) => (
        <div>
          <div>{dayjs(record.start_date).format('YYYY-MM-DD HH:mm')}</div>
          <div style={{ color: '#999' }}>至</div>
          <div>{dayjs(record.end_date).format('YYYY-MM-DD HH:mm')}</div>
        </div>
      ),
    },
    {
      title: '设备数量',
      dataIndex: 'device_count',
      key: 'device_count',
      width: 100,
    },
    {
      title: '在线率',
      dataIndex: 'online_rate',
      key: 'online_rate',
      render: (rate) => (
        <span style={{ color: rate >= 90 ? '#52c41a' : rate >= 70 ? '#faad14' : '#ff4d4f' }}>
          {rate.toFixed(1)}%
        </span>
      ),
    },
    {
      title: '平均压力 (MPa)',
      dataIndex: 'avg_pressure',
      key: 'avg_pressure',
      render: (val) => val?.toFixed(4) || '-',
    },
    {
      title: '总流量 (m³)',
      dataIndex: 'total_flow',
      key: 'total_flow',
      render: (val) => val?.toFixed(2) || '-',
    },
    {
      title: '告警数量',
      dataIndex: 'alert_count',
      key: 'alert_count',
      render: (count) => (
        <span style={{ color: count > 10 ? '#ff4d4f' : count > 5 ? '#faad14' : 'inherit' }}>
          {count}
        </span>
      ),
    },
    {
      title: '生成时间',
      dataIndex: 'generated_at',
      key: 'generated_at',
      render: (text) => dayjs(text).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => handleViewDetail(record)}
        >
          查看
        </Button>
      ),
    },
  ]

  const tabItems = [
    {
      key: 'list',
      label: '报表列表',
      children: (
        <>
          <Card
            title="生成报表"
            size="small"
            style={{ marginBottom: 16 }}
            extra={
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                loading={generating}
                onClick={handleGenerateReport}
              >
                立即生成
              </Button>
            }
          >
            <Row gutter={16} align="middle">
              <Col span={6}>
                <label style={{ display: 'block', marginBottom: 4, color: '#666' }}>统计周期</label>
                <Select
                  value={generatePeriod}
                  onChange={(val) => setGeneratePeriod(val)}
                  style={{ width: '100%' }}
                >
                  <Option value="daily">日报</Option>
                  <Option value="weekly">周报</Option>
                  <Option value="monthly">月报</Option>
                </Select>
              </Col>
              <Col span={6}>
                <label style={{ display: 'block', marginBottom: 4, color: '#666' }}>区域</label>
                <Select
                  placeholder="全部区域"
                  allowClear
                  value={generateArea}
                  onChange={setGenerateArea}
                  style={{ width: '100%' }}
                >
                  {areas.map((area) => (
                    <Option key={area.id} value={area.id}>
                      {area.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col span={6}>
                <label style={{ display: 'block', marginBottom: 4, color: '#666' }}>管线</label>
                <Select
                  placeholder="全部管线"
                  allowClear
                  value={generatePipeline}
                  onChange={setGeneratePipeline}
                  style={{ width: '100%' }}
                  disabled={!generateArea}
                >
                  {pipelines.map((pipeline) => (
                    <Option key={pipeline.id} value={pipeline.id}>
                      {pipeline.name}
                    </Option>
                  ))}
                </Select>
              </Col>
              <Col span={6}>
                <label style={{ display: 'block', marginBottom: 4, color: '#666' }}>说明</label>
                <div style={{ color: '#999', fontSize: 12 }}>
                  系统将自动统计指定周期内的所有监测数据
                </div>
              </Col>
            </Row>
          </Card>

          <Card
            title="历史报表"
            extra={
              <Space>
                <Select
                  placeholder="周期类型"
                  style={{ width: 120 }}
                  allowClear
                  value={selectedPeriod}
                  onChange={setSelectedPeriod}
                >
                  <Option value="daily">日报</Option>
                  <Option value="weekly">周报</Option>
                  <Option value="monthly">月报</Option>
                </Select>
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
                <RangePicker
                  value={dateRange}
                  onChange={setDateRange}
                  placeholder={['开始日期', '结束日期']}
                />
                <Button icon={<ReloadOutlined />} onClick={loadReports}>
                  刷新
                </Button>
              </Space>
            }
          >
            <Table
              columns={columns}
              dataSource={reports}
              rowKey="id"
              loading={loading}
              locale={{ emptyText: <Empty description="暂无报表数据" /> }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
            />
          </Card>
        </>
      ),
    },
    {
      key: 'summary',
      label: '数据概览',
      children: (
        <div>
          <Space style={{ marginBottom: 16 }}>
            <Button
              type={generatePeriod === 'daily' ? 'primary' : 'default'}
              onClick={() => {
                setGeneratePeriod('daily')
                loadSummary('daily')
              }}
            >
              今日概览
            </Button>
            <Button
              type={generatePeriod === 'weekly' ? 'primary' : 'default'}
              onClick={() => {
                setGeneratePeriod('weekly')
                loadSummary('weekly')
              }}
            >
              本周概览
            </Button>
            <Button
              type={generatePeriod === 'monthly' ? 'primary' : 'default'}
              onClick={() => {
                setGeneratePeriod('monthly')
                loadSummary('monthly')
              }}
            >
              本月概览
            </Button>
          </Space>

          {summaryData && (
            <>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="监测设备"
                      value={summaryData.device_count}
                      suffix="台"
                      prefix={<FileTextOutlined />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="设备在线率"
                      value={summaryData.online_rate}
                      suffix="%"
                      valueStyle={{ color: summaryData.online_rate >= 90 ? '#52c41a' : '#ff4d4f' }}
                      prefix={summaryData.online_rate >= 90 ? <CheckCircleOutlined /> : <WarningOutlined />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="告警数量"
                      value={summaryData.alert_count}
                      valueStyle={{ color: summaryData.alert_count > 10 ? '#ff4d4f' : 'inherit' }}
                      prefix={<AlertOutlined />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="数据完整性"
                      value={summaryData.data_completeness}
                      suffix="%"
                      valueStyle={{ color: summaryData.data_completeness >= 80 ? '#52c41a' : '#ff4d4f' }}
                      prefix={<CheckCircleOutlined />}
                    />
                  </Card>
                </Col>
              </Row>

              {summaryData.summary && summaryData.summary !== '运行状况良好' && (
                <Alert
                  message="运行摘要"
                  description={summaryData.summary}
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}

              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col span={8}>
                  <Card title="平均压力" size="small">
                    <Statistic
                      value={summaryData.avg_pressure?.toFixed(4) || 0}
                      suffix="MPa"
                    />
                    <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#999' }}>最高: {summaryData.max_pressure?.toFixed(4) || 0} MPa</span>
                      <span style={{ color: '#999' }}>最低: {summaryData.min_pressure?.toFixed(4) || 0} MPa</span>
                    </div>
                  </Card>
                </Col>
                <Col span={8}>
                  <Card title="平均温度" size="small">
                    <Statistic
                      value={summaryData.avg_temperature?.toFixed(1) || 0}
                      suffix="°C"
                    />
                  </Card>
                </Col>
                <Col span={8}>
                  <Card title="累计流量" size="small">
                    <Statistic
                      value={summaryData.total_flow?.toFixed(2) || 0}
                      suffix="m³"
                    />
                  </Card>
                </Col>
              </Row>

              <Card
                title="压力流量趋势"
                loading={summaryLoading}
                extra={<LineChartOutlined />}
              >
                <ReactECharts
                  option={getTrendChartOption()}
                  style={{ height: 300 }}
                  notMerge
                  lazyUpdate
                />
              </Card>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div>
      <Card>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />
      </Card>

      <Modal
        title={
          <Space>
            <FileTextOutlined />
            报表详情 - {selectedReport && periodLabels[selectedReport.period]}
          </Space>
        }
        open={detailModalVisible}
        width={800}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {selectedReport && (
          <>
            <Alert
              message="运行摘要"
              description={selectedReport.summary}
              type={selectedReport.summary.includes('良好') ? 'success' : 'warning'}
              showIcon
              style={{ marginBottom: 16 }}
            />

            <Descriptions bordered column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="报表ID">{selectedReport.id}</Descriptions.Item>
              <Descriptions.Item label="周期类型">
                <Tag color={periodColors[selectedReport.period]}>
                  {periodLabels[selectedReport.period]}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="统计开始">
                {dayjs(selectedReport.start_date).format('YYYY-MM-DD HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="统计结束">
                {dayjs(selectedReport.end_date).format('YYYY-MM-DD HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="生成时间">
                {dayjs(selectedReport.generated_at).format('YYYY-MM-DD HH:mm')}
              </Descriptions.Item>
              <Descriptions.Item label="生成人">{selectedReport.generated_by}</Descriptions.Item>
            </Descriptions>

            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              <Col span={12}>
                <Card size="small" title="设备统计">
                  <div style={{ marginBottom: 8 }}>
                    <span>设备总数: <b>{selectedReport.device_count}</b> 台</span>
                  </div>
                  <div>
                    <span>设备在线率: </span>
                    <Progress
                      percent={selectedReport.online_rate}
                      size="small"
                      strokeColor={selectedReport.online_rate >= 90 ? '#52c41a' : '#ff4d4f'}
                    />
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" title="数据质量">
                  <div style={{ marginBottom: 8 }}>
                    <span>告警数量: <b style={{ color: selectedReport.alert_count > 10 ? '#ff4d4f' : 'inherit' }}>{selectedReport.alert_count}</b> 次</span>
                  </div>
                  <div>
                    <span>数据完整性: </span>
                    <Progress
                      percent={selectedReport.data_completeness}
                      size="small"
                      strokeColor={selectedReport.data_completeness >= 80 ? '#52c41a' : '#ff4d4f'}
                    />
                  </div>
                </Card>
              </Col>
            </Row>

            <Card size="small" title="运行参数统计" style={{ marginBottom: 16 }}>
              <Row gutter={16}>
                <Col span={8}>
                  <Statistic
                    title="平均压力"
                    value={selectedReport.avg_pressure?.toFixed(4) || 0}
                    suffix="MPa"
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="平均温度"
                    value={selectedReport.avg_temperature?.toFixed(1) || 0}
                    suffix="°C"
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="累计流量"
                    value={selectedReport.total_flow?.toFixed(2) || 0}
                    suffix="m³"
                  />
                </Col>
              </Row>
              <Row gutter={16} style={{ marginTop: 16 }}>
                <Col span={8}>
                  <div style={{ color: '#666' }}>最高压力</div>
                  <div style={{ fontSize: 18, fontWeight: 'bold' }}>
                    {selectedReport.max_pressure?.toFixed(4) || 0} MPa
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ color: '#666' }}>最低压力</div>
                  <div style={{ fontSize: 18, fontWeight: 'bold' }}>
                    {selectedReport.min_pressure?.toFixed(4) || 0} MPa
                  </div>
                </Col>
              </Row>
            </Card>
          </>
        )}
      </Modal>
    </div>
  )
}
