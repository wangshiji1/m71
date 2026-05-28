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
  Form,
  Input,
  DatePicker,
  Tabs,
  Alert,
  Timeline,
} from 'antd'
import {
  ToolOutlined,
  WarningOutlined,
  AlertOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  EyeOutlined,
  PlusOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { workOrderApi, alertApi, areaApi, deviceApi } from '@/services/api'
import type { WorkOrder, Alert, Area, Device } from '@/services/api'

const { Option } = Select
const { TextArea } = Input
const { RangePicker } = DatePicker

const priorityColors: Record<string, string> = {
  low: 'green',
  medium: 'gold',
  high: 'orange',
  urgent: 'red',
}

const priorityText: Record<string, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急',
}

const priorityIcons: Record<string, React.ReactNode> = {
  low: <WarningOutlined style={{ color: '#52c41a' }} />,
  medium: <WarningOutlined style={{ color: '#faad14' }} />,
  high: <AlertOutlined style={{ color: '#fa8c16' }} />,
  urgent: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
}

const statusColors: Record<string, string> = {
  pending: 'default',
  assigned: 'blue',
  in_progress: 'processing',
  completed: 'success',
  cancelled: 'default',
}

const statusText: Record<string, string> = {
  pending: '待处理',
  assigned: '已派单',
  in_progress: '处理中',
  completed: '已完成',
  cancelled: '已取消',
}

const statusIcons: Record<string, React.ReactNode> = {
  pending: <ClockCircleOutlined />,
  assigned: <PlayCircleOutlined />,
  in_progress: <PauseCircleOutlined spin />,
  completed: <CheckCircleOutlined />,
  cancelled: <CloseCircleOutlined />,
}

const typeText: Record<string, string> = {
  maintenance: '日常维护',
  device_repair: '设备维修',
  parameter_adjustment: '参数调整',
  leak_inspection: '泄漏排查',
  inspection: '巡检',
  other: '其他',
}

export default function WorkOrders() {
  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [loading, setLoading] = useState(false)
  const [areas, setAreas] = useState<Area[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>()
  const [selectedPriority, setSelectedPriority] = useState<string | undefined>()
  const [selectedType, setSelectedType] = useState<string | undefined>()
  const [selectedArea, setSelectedArea] = useState<number | undefined>()
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [createModalVisible, setCreateModalVisible] = useState(false)
  const [statusModalVisible, setStatusModalVisible] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null)
  const [statistics, setStatistics] = useState<any>(null)
  const [createForm] = Form.useForm()
  const [statusForm] = Form.useForm()
  const [activeTab, setActiveTab] = useState('list')
  const [creatingFromAlert, setCreatingFromAlert] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      await Promise.all([
        loadOrders(),
        loadAreas(),
        loadDevices(),
        loadStatistics(),
        loadAlerts(),
      ])
    } catch (error) {
      console.error('加载数据失败:', error)
    }
  }

  const loadOrders = async () => {
    setLoading(true)
    try {
      const params: any = {
        skip: 0,
        limit: 50,
      }
      if (selectedStatus) params.status = selectedStatus
      if (selectedPriority) params.priority = selectedPriority
      if (selectedType) params.type = selectedType
      if (selectedArea) params.area_id = selectedArea

      const data = await workOrderApi.getOrders(params)
      setOrders(data.data)
    } catch (error) {
      console.error('加载工单失败:', error)
      message.error('加载工单失败')
    } finally {
      setLoading(false)
    }
  }

  const loadAreas = async () => {
    try {
      const data = await areaApi.getAll()
      setAreas(data)
    } catch (error) {
      console.error('加载区域失败:', error)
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

  const loadAlerts = async () => {
    try {
      const data = await alertApi.getAll({ status: 'active' })
      setAlerts(data)
    } catch (error) {
      console.error('加载告警失败:', error)
    }
  }

  const loadStatistics = async () => {
    try {
      const data = await workOrderApi.getStatistics()
      setStatistics(data)
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  }

  const handleViewDetail = async (order: WorkOrder) => {
    try {
      const detail = await workOrderApi.getOrderDetail(order.id)
      setSelectedOrder(detail)
      setDetailModalVisible(true)
    } catch (error) {
      console.error('加载工单详情失败:', error)
      message.error('加载工单详情失败')
    }
  }

  const handleCreateFromAlert = (alert: Alert) => {
    setCreatingFromAlert(true)
    createForm.setFieldsValue({
      alert_id: alert.id,
      title: `${alert.level.toUpperCase()}-${getDeviceName(alert.device_id)}-${alert.parameter}异常`,
      description: `告警来源: ${alert.message}\n告警参数: ${alert.parameter}\n当前值: ${alert.value}, 阈值: ${alert.threshold}`,
      priority: alert.level === 'alarm' ? 'urgent' : 'high',
      type: alert.alert_type === 'leak_risk' ? 'leak_inspection' :
            alert.alert_type === 'offline' ? 'device_repair' : 'parameter_adjustment',
    })
    setCreateModalVisible(true)
  }

  const handleCreateOrder = async () => {
    try {
      const values = await createForm.validateFields()
      
      let result
      if (values.alert_id && creatingFromAlert) {
        result = await workOrderApi.createOrderFromAlert(values.alert_id, {
          title: values.title,
          status: 'pending',
          assigned_to: values.assigned_to,
          created_by: 'admin',
        })
      } else {
        result = await workOrderApi.createOrder({
          title: values.title,
          description: values.description,
          type: values.type,
          priority: values.priority,
          status: 'pending',
          device_id: values.device_id,
          area_id: values.area_id,
          assigned_to: values.assigned_to,
          created_by: 'admin',
          deadline_days: values.deadline_days,
          remarks: values.remarks,
        })
      }

      message.success('工单创建成功')
      setCreateModalVisible(false)
      createForm.resetFields()
      setCreatingFromAlert(false)
      loadOrders()
      loadStatistics()
    } catch (error: any) {
      console.error('创建工单失败:', error)
      message.error(error?.message || '创建工单失败')
    }
  }

  const handleUpdateStatus = async () => {
    try {
      const values = await statusForm.validateFields()
      await workOrderApi.updateStatus(selectedOrder!.id, {
        status: values.status,
        assigned_to: values.assigned_to,
        resolution: values.resolution,
        remarks: values.remarks,
      })
      message.success('状态更新成功')
      setStatusModalVisible(false)
      statusForm.resetFields()
      loadOrders()
      loadStatistics()
      if (selectedOrder) {
        handleViewDetail(selectedOrder)
      }
    } catch (error) {
      console.error('更新状态失败:', error)
      message.error('更新状态失败')
    }
  }

  const getDeviceName = (deviceId?: number) => {
    if (!deviceId) return '-'
    const device = devices.find((d) => d.id === deviceId)
    return device?.name || `设备#${deviceId}`
  }

  const getAreaName = (areaId?: number) => {
    if (!areaId) return '-'
    const area = areas.find((a) => a.id === areaId)
    return area?.name || `区域#${areaId}`
  }

  const isOverdue = (deadline: string, status: string) => {
    if (status === 'completed' || status === 'cancelled') return false
    return dayjs(deadline).isBefore(dayjs())
  }

  const getTimelineData = (order: WorkOrder) => {
    const items = []
    items.push({
      color: 'blue',
      children: (
        <div>
          <p><b>工单创建</b></p>
          <p style={{ color: '#999' }}>{dayjs(order.created_at).format('YYYY-MM-DD HH:mm')}</p>
          <p>创建人: {order.created_by}</p>
        </div>
      ),
    })

    if (order.status !== 'pending') {
      items.push({
        color: 'blue',
        children: (
          <div>
            <p><b>已派单</b></p>
            <p>处理人: {order.assigned_to || '-'}</p>
          </div>
        ),
      })
    }

    if (order.status === 'in_progress' || order.status === 'completed') {
      items.push({
        color: 'orange',
        children: (
          <div>
            <p><b>处理中</b></p>
            {order.started_at && (
              <p style={{ color: '#999' }}>{dayjs(order.started_at).format('YYYY-MM-DD HH:mm')}</p>
            )}
          </div>
        ),
      })
    }

    if (order.status === 'completed') {
      items.push({
        color: 'green',
        children: (
          <div>
            <p><b>已完成</b></p>
            {order.completed_at && (
              <p style={{ color: '#999' }}>{dayjs(order.completed_at).format('YYYY-MM-DD HH:mm')}</p>
            )}
            {order.resolution && <p>处理结果: {order.resolution}</p>}
          </div>
        ),
      })
    }

    if (order.status === 'cancelled') {
      items.push({
        color: 'gray',
        children: (
          <div>
            <p><b>已取消</b></p>
            {order.remarks && <p>原因: {order.remarks}</p>}
          </div>
        ),
      })
    }

    return items
  }

  const columns: ColumnsType<WorkOrder> = [
    {
      title: '工单编号',
      dataIndex: 'order_no',
      key: 'order_no',
      render: (text) => <code>{text}</code>,
      width: 180,
    },
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type) => typeText[type] || type,
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 80,
      render: (priority) => (
        <Tag color={priorityColors[priority]} icon={priorityIcons[priority]}>
          {priorityText[priority]}
        </Tag>
      ),
      sorter: (a, b) => {
        const order = { urgent: 4, high: 3, medium: 2, low: 1 }
        return order[b.priority] - order[a.priority]
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status, record) => (
        <div>
          <Tag color={statusColors[status]} icon={statusIcons[status]}>
            {statusText[status]}
          </Tag>
          {isOverdue(record.deadline, status) && (
            <div>
              <Tag color="red" icon={<ExclamationCircleOutlined />}>
                已逾期
              </Tag>
            </div>
          )}
        </div>
      ),
    },
    {
      title: '关联设备',
      key: 'device',
      width: 120,
      render: (_, record) => getDeviceName(record.device_id),
    },
    {
      title: '处理人',
      dataIndex: 'assigned_to',
      key: 'assigned_to',
      width: 80,
      render: (text) => text || '-',
    },
    {
      title: '截止日期',
      dataIndex: 'deadline',
      key: 'deadline',
      width: 150,
      render: (deadline, record) => (
        <span style={{ color: isOverdue(deadline, record.status) ? '#ff4d4f' : 'inherit' }}>
          {dayjs(deadline).format('YYYY-MM-DD HH:mm')}
        </span>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 150,
      render: (text) => dayjs(text).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            详情
          </Button>
          {record.status !== 'completed' && record.status !== 'cancelled' && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setSelectedOrder(record)
                statusForm.setFieldsValue({
                  status: record.status,
                  assigned_to: record.assigned_to,
                })
                setStatusModalVisible(true)
              }}
            >
              更新状态
            </Button>
          )}
        </Space>
      ),
    },
  ]

  const tabItems = [
    {
      key: 'list',
      label: '工单列表',
      children: (
        <>
          <Card
            title="待处理告警"
            size="small"
            style={{ marginBottom: 16 }}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                setCreatingFromAlert(false)
                createForm.resetFields()
                setCreateModalVisible(true)
              }}>
                创建工单
              </Button>
            }
          >
            {alerts.length > 0 ? (
              <Row gutter={[16, 16]}>
                {alerts.slice(0, 4).map((alert) => (
                  <Col span={6} key={alert.id}>
                    <Alert
                      message={alert.message}
                      description={
                        <div>
                          <div>设备: {getDeviceName(alert.device_id)}</div>
                          <div>参数: {alert.parameter} = {alert.value} (阈值: {alert.threshold})</div>
                          <Button
                            type="link"
                            size="small"
                            icon={<ToolOutlined />}
                            style={{ padding: 0, marginTop: 4 }}
                            onClick={() => handleCreateFromAlert(alert)}
                          >
                            一键创建工单
                          </Button>
                        </div>
                      }
                      type={alert.level === 'alarm' ? 'error' : 'warning'}
                      showIcon
                      action={null}
                    />
                  </Col>
                ))}
              </Row>
            ) : (
              <Empty description="暂无待处理告警" />
            )}
          </Card>

          <Card
            title="工单列表"
            extra={
              <Space>
                <Select
                  placeholder="状态"
                  style={{ width: 120 }}
                  allowClear
                  value={selectedStatus}
                  onChange={setSelectedStatus}
                >
                  <Option value="pending">待处理</Option>
                  <Option value="assigned">已派单</Option>
                  <Option value="in_progress">处理中</Option>
                  <Option value="completed">已完成</Option>
                  <Option value="cancelled">已取消</Option>
                </Select>
                <Select
                  placeholder="优先级"
                  style={{ width: 100 }}
                  allowClear
                  value={selectedPriority}
                  onChange={setSelectedPriority}
                >
                  <Option value="low">低</Option>
                  <Option value="medium">中</Option>
                  <Option value="high">高</Option>
                  <Option value="urgent">紧急</Option>
                </Select>
                <Select
                  placeholder="类型"
                  style={{ width: 120 }}
                  allowClear
                  value={selectedType}
                  onChange={setSelectedType}
                >
                  <Option value="maintenance">日常维护</Option>
                  <Option value="device_repair">设备维修</Option>
                  <Option value="parameter_adjustment">参数调整</Option>
                  <Option value="leak_inspection">泄漏排查</Option>
                  <Option value="inspection">巡检</Option>
                  <Option value="other">其他</Option>
                </Select>
                <Select
                  placeholder="区域"
                  style={{ width: 120 }}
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
                <RangePicker
                  value={dateRange}
                  onChange={setDateRange}
                  placeholder={['开始日期', '结束日期']}
                />
                <Button icon={<ReloadOutlined />} onClick={loadOrders}>
                  刷新
                </Button>
              </Space>
            }
          >
            <Table
              columns={columns}
              dataSource={orders}
              rowKey="id"
              loading={loading}
              locale={{ emptyText: <Empty description="暂无工单数据" /> }}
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
      key: 'stats',
      label: '工单统计',
      children: (
        <div>
          {statistics && (
            <>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="今日创建"
                      value={statistics.today_created}
                      valueStyle={{ color: '#1890ff' }}
                      prefix={<FileTextOutlined />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="已逾期"
                      value={statistics.overdue}
                      valueStyle={{ color: '#ff4d4f' }}
                      prefix={<ExclamationCircleOutlined />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="处理中"
                      value={statistics.by_status?.in_progress || 0}
                      valueStyle={{ color: '#fa8c16' }}
                      prefix={<PauseCircleOutlined spin />}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card>
                    <Statistic
                      title="已完成"
                      value={statistics.by_status?.completed || 0}
                      valueStyle={{ color: '#52c41a' }}
                      prefix={<CheckCircleOutlined />}
                    />
                  </Card>
                </Col>
              </Row>

              <Row gutter={[16, 16]}>
                <Col span={12}>
                  <Card title="按状态分布">
                    {Object.entries(statistics.by_status || {}).map(([status, count]) => (
                      <div key={status} style={{ marginBottom: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span>{statusText[status] || status}</span>
                          <span>{count as number}</span>
                        </div>
                      </div>
                    ))}
                  </Card>
                </Col>
                <Col span={12}>
                  <Card title="按优先级分布">
                    {Object.entries(statistics.by_priority || {}).map(([priority, count]) => (
                      <div key={priority} style={{ marginBottom: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Tag color={priorityColors[priority]} icon={priorityIcons[priority]}>
                            {priorityText[priority]}
                          </Tag>
                          <span>{count as number}</span>
                        </div>
                      </div>
                    ))}
                  </Card>
                </Col>
              </Row>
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
            <ToolOutlined />
            工单详情
          </Space>
        }
        open={detailModalVisible}
        width={900}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          selectedOrder && selectedOrder.status !== 'completed' && selectedOrder.status !== 'cancelled' && (
            <Button
              key="update"
              type="primary"
              onClick={() => {
                statusForm.setFieldsValue({
                  status: selectedOrder!.status,
                  assigned_to: selectedOrder!.assigned_to,
                })
                setStatusModalVisible(true)
              }}
            >
              更新状态
            </Button>
          ),
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {selectedOrder && (
          <Row gutter={16}>
            <Col span={14}>
              <Descriptions bordered column={1} size="small" style={{ marginBottom: 16 }}>
                <Descriptions.Item label="工单编号">
                  <code>{selectedOrder.order_no}</code>
                </Descriptions.Item>
                <Descriptions.Item label="标题">{selectedOrder.title}</Descriptions.Item>
                <Descriptions.Item label="描述">
                  <div style={{ whiteSpace: 'pre-wrap' }}>{selectedOrder.description}</div>
                </Descriptions.Item>
                <Descriptions.Item label="类型">{typeText[selectedOrder.type] || selectedOrder.type}</Descriptions.Item>
                <Descriptions.Item label="优先级">
                  <Tag color={priorityColors[selectedOrder.priority]} icon={priorityIcons[selectedOrder.priority]}>
                    {priorityText[selectedOrder.priority]}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={statusColors[selectedOrder.status]} icon={statusIcons[selectedOrder.status]}>
                    {statusText[selectedOrder.status]}
                  </Tag>
                  {isOverdue(selectedOrder.deadline, selectedOrder.status) && (
                    <Tag color="red" icon={<ExclamationCircleOutlined />} style={{ marginLeft: 8 }}>
                      已逾期
                    </Tag>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="关联设备">{getDeviceName(selectedOrder.device_id)}</Descriptions.Item>
                <Descriptions.Item label="所属区域">{getAreaName(selectedOrder.area_id)}</Descriptions.Item>
                <Descriptions.Item label="处理人">{selectedOrder.assigned_to || '-'}</Descriptions.Item>
                <Descriptions.Item label="创建人">{selectedOrder.created_by}</Descriptions.Item>
                <Descriptions.Item label="创建时间">
                  {dayjs(selectedOrder.created_at).format('YYYY-MM-DD HH:mm')}
                </Descriptions.Item>
                <Descriptions.Item label="截止时间">
                  <span style={{ color: isOverdue(selectedOrder.deadline, selectedOrder.status) ? '#ff4d4f' : 'inherit' }}>
                    {dayjs(selectedOrder.deadline).format('YYYY-MM-DD HH:mm')}
                  </span>
                </Descriptions.Item>
                {selectedOrder.started_at && (
                  <Descriptions.Item label="开始时间">
                    {dayjs(selectedOrder.started_at).format('YYYY-MM-DD HH:mm')}
                  </Descriptions.Item>
                )}
                {selectedOrder.completed_at && (
                  <Descriptions.Item label="完成时间">
                    {dayjs(selectedOrder.completed_at).format('YYYY-MM-DD HH:mm')}
                  </Descriptions.Item>
                )}
                {selectedOrder.resolution && (
                  <Descriptions.Item label="处理结果">{selectedOrder.resolution}</Descriptions.Item>
                )}
                {selectedOrder.remarks && (
                  <Descriptions.Item label="备注">{selectedOrder.remarks}</Descriptions.Item>
                )}
              </Descriptions>

              {selectedOrder.alert_info && (
                <Alert
                  message="关联告警信息"
                  description={
                    <div>
                      <div>告警等级: {selectedOrder.alert_info.level}</div>
                      <div>告警信息: {selectedOrder.alert_info.message}</div>
                      <div>参数: {selectedOrder.alert_info.parameter} = {selectedOrder.alert_info.value} (阈值: {selectedOrder.alert_info.threshold})</div>
                    </div>
                  }
                  type={selectedOrder.alert_info.level === 'alarm' ? 'error' : 'warning'}
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}
            </Col>
            <Col span={10}>
              <Card title="工单进度" size="small">
                <Timeline items={getTimelineData(selectedOrder)} />
              </Card>
            </Col>
          </Row>
        )}
      </Modal>

      <Modal
        title={
          <Space>
            <PlusOutlined />
            {creatingFromAlert ? '从告警创建工单' : '创建工单'}
          </Space>
        }
        open={createModalVisible}
        width={700}
        onCancel={() => {
          setCreateModalVisible(false)
          createForm.resetFields()
          setCreatingFromAlert(false)
        }}
        footer={[
          <Button key="cancel" onClick={() => {
            setCreateModalVisible(false)
            createForm.resetFields()
            setCreatingFromAlert(false)
          }}>
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={handleCreateOrder}>
            创建
          </Button>,
        ]}
      >
        <Form form={createForm} layout="vertical">
          {creatingFromAlert && (
            <Form.Item name="alert_id" label="关联告警" hidden>
              <Input />
            </Form.Item>
          )}
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="title"
                label="工单标题"
                rules={[{ required: true, message: '请输入工单标题' }]}
              >
                <Input placeholder="请输入工单标题" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="type"
                label="工单类型"
                rules={[{ required: true, message: '请选择工单类型' }]}
              >
                <Select placeholder="请选择工单类型">
                  <Option value="maintenance">日常维护</Option>
                  <Option value="device_repair">设备维修</Option>
                  <Option value="parameter_adjustment">参数调整</Option>
                  <Option value="leak_inspection">泄漏排查</Option>
                  <Option value="inspection">巡检</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="priority"
                label="优先级"
                rules={[{ required: true, message: '请选择优先级' }]}
              >
                <Select placeholder="请选择优先级">
                  <Option value="low">低</Option>
                  <Option value="medium">中</Option>
                  <Option value="high">高</Option>
                  <Option value="urgent">紧急</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="deadline_days"
                label="截止日期(天)"
                initialValue={3}
              >
                <Select placeholder="选择截止日期">
                  <Option value={0.5}>12小时内</Option>
                  <Option value={1}>1天内</Option>
                  <Option value={3}>3天内</Option>
                  <Option value={7}>7天内</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          {!creatingFromAlert && (
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="area_id" label="所属区域">
                  <Select placeholder="请选择区域" onChange={(val) => {
                    // 可以根据区域过滤设备
                  }}>
                    {areas.map((area) => (
                      <Option key={area.id} value={area.id}>
                        {area.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="device_id" label="关联设备">
                  <Select placeholder="请选择设备" showSearch optionFilterProp="children">
                    {devices.map((device) => (
                      <Option key={device.id} value={device.id}>
                        {device.name} ({device.device_code})
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
            </Row>
          )}
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="assigned_to" label="处理人">
                <Input placeholder="请输入处理人姓名" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="description"
                label="工单描述"
                rules={[{ required: true, message: '请输入工单描述' }]}
              >
                <TextArea rows={4} placeholder="请详细描述问题和处理要求" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="remarks" label="备注">
                <TextArea rows={2} placeholder="其他备注信息" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="更新工单状态"
        open={statusModalVisible}
        onCancel={() => {
          setStatusModalVisible(false)
          statusForm.resetFields()
        }}
        footer={[
          <Button key="cancel" onClick={() => {
            setStatusModalVisible(false)
            statusForm.resetFields()
          }}>
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={handleUpdateStatus}>
            确认
          </Button>,
        ]}
      >
        <Form form={statusForm} layout="vertical">
          <Form.Item
            name="status"
            label="工单状态"
            rules={[{ required: true, message: '请选择状态' }]}
          >
            <Select placeholder="请选择工单状态">
              <Option value="pending">待处理</Option>
              <Option value="assigned">已派单</Option>
              <Option value="in_progress">处理中</Option>
              <Option value="completed">已完成</Option>
              <Option value="cancelled">已取消</Option>
            </Select>
          </Form.Item>
          <Form.Item name="assigned_to" label="处理人">
            <Input placeholder="请输入处理人姓名" />
          </Form.Item>
          <Form.Item
            name="resolution"
            label="处理结果"
            rules={[{
              validator: (_, value) => {
                const status = statusForm.getFieldValue('status')
                if (status === 'completed' && !value) {
                  return Promise.reject('请填写处理结果')
                }
                return Promise.resolve()
              }
            }]}
          >
            <TextArea rows={3} placeholder="请填写处理结果（完成时必填）" />
          </Form.Item>
          <Form.Item name="remarks" label="备注">
            <TextArea rows={2} placeholder="其他备注信息" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
