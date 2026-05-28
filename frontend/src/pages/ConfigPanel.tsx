import { useState, useEffect } from 'react'
import {
  Card,
  Form,
  Input,
  InputNumber,
  Button,
  Table,
  Modal,
  Select,
  Switch,
  Tabs,
  message,
  Popconfirm,
  Space,
  Tag,
  Descriptions,
  Code,
  Divider,
  Row,
  Col,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'
import { areaApi, pipelineApi, deviceApi, alertApi, deviceConfigApi } from '@/services/api'
import type { Area, Pipeline, Device, AlertRule } from '@/types'
import type { DeviceConfigResponse, ConfigCommand, AdaptPreviewResponse } from '@/services/api'
import type { ColumnType } from 'antd/es/table'

const { Option } = Select
const { TabPane } = Tabs

export default function ConfigPanel() {
  const [areas, setAreas] = useState<Area[]>([])
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [alertRules, setAlertRules] = useState<AlertRule[]>([])
  const [modalVisible, setModalVisible] = useState(false)
  const [modalType, setModalType] = useState<'area' | 'pipeline' | 'device' | 'rule'>('area')
  const [editingItem, setEditingItem] = useState<any>(null)
  const [form] = Form.useForm()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const [areasData, pipelinesData, devicesData, rulesData] = await Promise.all([
      areaApi.getAll(),
      pipelineApi.getAll(),
      deviceApi.getAll(),
      alertApi.getRules(),
    ])
    setAreas(areasData)
    setPipelines(pipelinesData)
    setDevices(devicesData)
    setAlertRules(rulesData)
  }

  const handleAdd = (type: 'area' | 'pipeline' | 'device' | 'rule') => {
    setModalType(type)
    setEditingItem(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (type: 'area' | 'pipeline' | 'device' | 'rule', item: any) => {
    setModalType(type)
    setEditingItem(item)
    form.setFieldsValue(item)
    setModalVisible(true)
  }

  const handleDelete = async (type: 'area' | 'pipeline' | 'device' | 'rule', id: number) => {
    try {
      if (type === 'area') await areaApi.delete(id)
      else if (type === 'pipeline') await pipelineApi.delete(id)
      else if (type === 'device') await deviceApi.delete(id)
      else if (type === 'rule') await alertApi.deleteRule(id)
      message.success('删除成功')
      loadData()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      if (editingItem) {
        if (modalType === 'area') await areaApi.update(editingItem.id, values)
        else if (modalType === 'pipeline') await pipelineApi.update(editingItem.id, values)
        else if (modalType === 'device') await deviceApi.update(editingItem.id, values)
        else if (modalType === 'rule') await alertApi.updateRule(editingItem.id, values)
      } else {
        if (modalType === 'area') await areaApi.create(values)
        else if (modalType === 'pipeline') await pipelineApi.create(values)
        else if (modalType === 'device') await deviceApi.create(values)
        else if (modalType === 'rule') await alertApi.createRule(values)
      }
      message.success(editingItem ? '更新成功' : '创建成功')
      setModalVisible(false)
      loadData()
    } catch (error) {
      message.error('操作失败')
    }
  }

  const areaColumns = [
    { title: '区域名称', dataIndex: 'name', key: 'name' },
    { title: '描述', dataIndex: 'description', key: 'description' },
    { title: '位置', dataIndex: 'location', key: 'location' },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Area) => (
        <>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit('area', record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除?"
            onConfirm={() => handleDelete('area', record.id)}
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </>
      ),
    },
  ]

  const pipelineColumns = [
    { title: '管线名称', dataIndex: 'name', key: 'name' },
    {
      title: '所属区域',
      dataIndex: 'area_id',
      key: 'area_id',
      render: (id: number) => areas.find((a) => a.id === id)?.name,
    },
    { title: '管径(mm)', dataIndex: 'diameter', key: 'diameter' },
    { title: '长度(km)', dataIndex: 'length', key: 'length' },
    { title: '材质', dataIndex: 'material', key: 'material' },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Pipeline) => (
        <>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit('pipeline', record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除?"
            onConfirm={() => handleDelete('pipeline', record.id)}
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </>
      ),
    },
  ]

  const deviceColumns = [
    { title: '设备编码', dataIndex: 'device_code', key: 'device_code' },
    { title: '设备名称', dataIndex: 'name', key: 'name' },
    { title: '设备类型', dataIndex: 'device_type', key: 'device_type' },
    {
      title: '所属区域',
      dataIndex: 'area_id',
      key: 'area_id',
      render: (id: number) => areas.find((a) => a.id === id)?.name,
    },
    {
      title: '所属管线',
      dataIndex: 'pipeline_id',
      key: 'pipeline_id',
      render: (id: number) => pipelines.find((p) => p.id === id)?.name,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (status === 'active' ? '启用' : '停用'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Device) => (
        <>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit('device', record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除?"
            onConfirm={() => handleDelete('device', record.id)}
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </>
      ),
    },
  ]

  const ruleColumns = [
    {
      title: '设备',
      dataIndex: 'device_id',
      key: 'device_id',
      render: (id: number) => devices.find((d) => d.id === id)?.name,
    },
    { title: '参数', dataIndex: 'parameter', key: 'parameter' },
    { title: '预警下限', dataIndex: 'warning_low', key: 'warning_low' },
    { title: '预警上限', dataIndex: 'warning_high', key: 'warning_high' },
    { title: '告警下限', dataIndex: 'alarm_low', key: 'alarm_low' },
    { title: '告警上限', dataIndex: 'alarm_high', key: 'alarm_high' },
    {
      title: '启用',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => (enabled ? '是' : '否'),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: AlertRule) => (
        <>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit('rule', record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除?"
            onConfirm={() => handleDelete('rule', record.id)}
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </>
      ),
    },
  ]

  const getModalTitle = () => {
    const titles: Record<string, string> = {
      area: editingItem ? '编辑区域' : '新增区域',
      pipeline: editingItem ? '编辑管线' : '新增管线',
      device: editingItem ? '编辑设备' : '新增设备',
      rule: editingItem ? '编辑告警规则' : '新增告警规则',
    }
    return titles[modalType]
  }

  const renderFormFields = () => {
    if (modalType === 'area') {
      return (
        <>
          <Form.Item name="name" label="区域名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="location" label="位置">
            <Input />
          </Form.Item>
        </>
      )
    } else if (modalType === 'pipeline') {
      return (
        <>
          <Form.Item name="name" label="管线名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="area_id" label="所属区域" rules={[{ required: true }]}>
            <Select>
              {areas.map((area) => (
                <Option key={area.id} value={area.id}>
                  {area.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="diameter" label="管径(mm)">
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="length" label="长度(km)">
            <InputNumber style={{ width: '100%' }} step={0.1} />
          </Form.Item>
          <Form.Item name="material" label="材质">
            <Input />
          </Form.Item>
        </>
      )
    } else if (modalType === 'device') {
      return (
        <>
          <Form.Item name="device_code" label="设备编码" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="name" label="设备名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="device_type" label="设备类型">
            <Select>
              <Option value="pressure_gauge">压力计</Option>
              <Option value="flow_meter">流量计</Option>
              <Option value="temperature_sensor">温度传感器</Option>
              <Option value="multi_sensor">多功能传感器</Option>
            </Select>
          </Form.Item>
          <Form.Item name="area_id" label="所属区域">
            <Select>
              {areas.map((area) => (
                <Option key={area.id} value={area.id}>
                  {area.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="pipeline_id" label="所属管线">
            <Select>
              {pipelines.map((pipe) => (
                <Option key={pipe.id} value={pipe.id}>
                  {pipe.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="status" label="状态" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="停用" />
          </Form.Item>
        </>
      )
    } else if (modalType === 'rule') {
      return (
        <>
          <Form.Item name="device_id" label="设备" rules={[{ required: true }]}>
            <Select>
              {devices.map((device) => (
                <Option key={device.id} value={device.id}>
                  {device.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="parameter" label="参数" rules={[{ required: true }]}>
            <Select>
              <Option value="pressure">压力</Option>
              <Option value="flow_rate">瞬时流量</Option>
              <Option value="temperature">温度</Option>
            </Select>
          </Form.Item>
          <Form.Item name="warning_low" label="预警下限">
            <InputNumber style={{ width: '100%' }} step={0.01} />
          </Form.Item>
          <Form.Item name="warning_high" label="预警上限">
            <InputNumber style={{ width: '100%' }} step={0.01} />
          </Form.Item>
          <Form.Item name="alarm_low" label="告警下限">
            <InputNumber style={{ width: '100%' }} step={0.01} />
          </Form.Item>
          <Form.Item name="alarm_high" label="告警上限">
            <InputNumber style={{ width: '100%' }} step={0.01} />
          </Form.Item>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch defaultChecked />
          </Form.Item>
        </>
      )
    }
    return null
  }

  return (
    <div>
      <Tabs defaultActiveKey="1">
        <TabPane tab="区域管理" key="1">
          <Card
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd('area')}>
                新增区域
              </Button>
            }
          >
            <Table columns={areaColumns} dataSource={areas} rowKey="id" />
          </Card>
        </TabPane>
        <TabPane tab="管线管理" key="2">
          <Card
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd('pipeline')}>
                新增管线
              </Button>
            }
          >
            <Table columns={pipelineColumns} dataSource={pipelines} rowKey="id" />
          </Card>
        </TabPane>
        <TabPane tab="设备管理" key="3">
          <Card
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd('device')}>
                新增设备
              </Button>
            }
          >
            <Table columns={deviceColumns} dataSource={devices} rowKey="id" />
          </Card>
        </TabPane>
        <TabPane tab="告警规则" key="4">
          <Card
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd('rule')}>
                新增规则
              </Button>
            }
          >
            <Table columns={ruleColumns} dataSource={alertRules} rowKey="id" />
          </Card>
        </TabPane>
        <TabPane tab="设备配置管理" key="5">
          <DeviceConfigPanel devices={devices} />
        </TabPane>
      </Tabs>

      <Modal
        title={getModalTitle()}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          {renderFormFields()}
        </Form>
      </Modal>
    </div>
  )
}

function DeviceConfigPanel({ devices }: { devices: Device[] }) {
  const [selectedDevice, setSelectedDevice] = useState<number | null>(null)
  const [config, setConfig] = useState<DeviceConfigResponse | null>(null)
  const [commands, setCommands] = useState<ConfigCommand[]>([])
  const [configForm] = Form.useForm()
  const [previewModalVisible, setPreviewModalVisible] = useState(false)
  const [adaptPreview, setAdaptPreview] = useState<AdaptPreviewResponse | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (selectedDevice) {
      loadDeviceConfig(selectedDevice)
      loadDeviceCommands(selectedDevice)
    } else {
      setConfig(null)
      setCommands([])
    }
  }, [selectedDevice])

  const loadDeviceConfig = async (deviceId: number) => {
    try {
      const data = await deviceConfigApi.getConfig(deviceId)
      setConfig(data)
      configForm.setFieldsValue(data.config)
    } catch (error) {
      message.error('加载设备配置失败')
    }
  }

  const loadDeviceCommands = async (deviceId: number) => {
    try {
      const data = await deviceConfigApi.getCommands(deviceId)
      setCommands(data)
    } catch (error) {
      console.error('加载命令历史失败:', error)
    }
  }

  const handlePreviewConfig = async () => {
    if (!selectedDevice || !config) return
    const values = configForm.getFieldsValue()
    
    try {
      const result = await deviceConfigApi.previewAdapt(config.protocol_version, values)
      setAdaptPreview(result)
      setPreviewModalVisible(true)
    } catch (error) {
      message.error('预览配置失败')
    }
  }

  const handleSubmitConfig = async () => {
    if (!selectedDevice) return
    const values = configForm.getFieldsValue()
    
    setLoading(true)
    try {
      const result = await deviceConfigApi.setConfig(selectedDevice, values)
      message.success(result.message)
      loadDeviceCommands(selectedDevice)
      loadDeviceConfig(selectedDevice)
    } catch (error: any) {
      message.error(error.response?.data?.detail || '配置下发失败')
    }
    setLoading(false)
  }

  const handleRetryCommand = async (commandId: number) => {
    try {
      await deviceConfigApi.retryCommand(commandId)
      message.success('命令已重新下发')
      if (selectedDevice) {
        loadDeviceCommands(selectedDevice)
      }
    } catch (error) {
      message.error('重试失败')
    }
  }

  const commandColumns: ColumnType<ConfigCommand>[] = [
    {
      title: '命令ID',
      dataIndex: 'id',
      key: 'id',
      width: 80,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          pending: { color: 'blue', text: '等待执行' },
          success: { color: 'green', text: '成功' },
          failed: { color: 'red', text: '失败' },
          retrying: { color: 'orange', text: '重试中' },
        }
        const info = statusMap[status] || { color: 'default', text: status }
        return <Tag color={info.color}>{info.text}</Tag>
      },
    },
    {
      title: '重试次数',
      dataIndex: 'retry_count',
      key: 'retry_count',
      width: 100,
      render: (count: number, record: ConfigCommand) => (
        <span>{count} / {record.max_retries}</span>
      ),
    },
    {
      title: '下发时间',
      dataIndex: 'issued_at',
      key: 'issued_at',
      width: 180,
      render: (time: string) => new Date(time).toLocaleString(),
    },
    {
      title: '错误信息',
      dataIndex: 'error_message',
      key: 'error_message',
      ellipsis: true,
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_, record) => (
        record.status === 'failed' ? (
          <Button
            type="link"
            size="small"
            icon={<SyncOutlined />}
            onClick={() => handleRetryCommand(record.id)}
          >
            重试
          </Button>
        ) : null
      ),
    },
  ]

  const renderConfigFields = () => {
    if (!config) return null

    const supportedParams = config.supported_parameters
    const fields: JSX.Element[] = []

    if (supportedParams.includes('sampling_interval')) {
      fields.push(
        <Form.Item
          key="sampling_interval"
          name="sampling_interval"
          label="采样间隔(秒)"
          tooltip={config.protocol_version.startsWith('v0') ? '老旧终端支持范围: 10-3600' : '建议范围: 1-3600'}
        >
          <InputNumber
            min={config.protocol_version.startsWith('v0') ? 10 : 1}
            max={3600}
            style={{ width: '100%' }}
          />
        </Form.Item>
      )
    }

    if (supportedParams.includes('upload_interval')) {
      fields.push(
        <Form.Item
          key="upload_interval"
          name="upload_interval"
          label="上报间隔(秒)"
        >
          <InputNumber min={5} max={3600} style={{ width: '100%' }} />
        </Form.Item>
      )
    }

    if (supportedParams.includes('pressure_low_warning')) {
      fields.push(
        <Form.Item
          key="pressure_low_warning"
          name="pressure_low_warning"
          label="压力预警下限(MPa)"
        >
          <InputNumber step={0.01} style={{ width: '100%' }} />
        </Form.Item>
      )
    }

    if (supportedParams.includes('pressure_high_warning')) {
      fields.push(
        <Form.Item
          key="pressure_high_warning"
          name="pressure_high_warning"
          label="压力预警上限(MPa)"
        >
          <InputNumber step={0.01} style={{ width: '100%' }} />
        </Form.Item>
      )
    }

    if (supportedParams.includes('pressure_low_alarm')) {
      fields.push(
        <Form.Item
          key="pressure_low_alarm"
          name="pressure_low_alarm"
          label="压力告警下限(MPa)"
        >
          <InputNumber step={0.01} style={{ width: '100%' }} />
        </Form.Item>
      )
    }

    if (supportedParams.includes('pressure_high_alarm')) {
      fields.push(
        <Form.Item
          key="pressure_high_alarm"
          name="pressure_high_alarm"
          label="压力告警上限(MPa)"
        >
          <InputNumber step={0.01} style={{ width: '100%' }} />
        </Form.Item>
      )
    }

    return fields
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="large">
      <Card title="选择设备">
        <Select
          style={{ width: 400 }}
          placeholder="请选择要配置的设备"
          value={selectedDevice}
          onChange={setSelectedDevice}
          showSearch
          optionFilterProp="children"
        >
          {devices.map((device) => (
            <Option key={device.id} value={device.id}>
              {device.name} ({device.device_code}) - 协议: {device.protocol_version || 'v1.0'}
            </Option>
          ))}
        </Select>
      </Card>

      {config && (
        <Row gutter={16}>
          <Col span={12}>
            <Card title="设备信息">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="设备编码">{config.device_code}</Descriptions.Item>
                <Descriptions.Item label="协议版本">
                  <Tag color={config.protocol_version.startsWith('v0') ? 'orange' : 'blue'}>
                    {config.protocol_version}
                  </Tag>
                  {config.protocol_version.startsWith('v0') && (
                    <Tag color="red" style={{ marginLeft: 8 }}>老旧终端</Tag>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="配置版本">{config.config_version}</Descriptions.Item>
                <Descriptions.Item label="最后同步">
                  {config.last_config_sync ? new Date(config.last_config_sync).toLocaleString() : '从未同步'}
                </Descriptions.Item>
              </Descriptions>

              <Divider>支持的配置参数</Divider>
              <Space wrap>
                {config.supported_parameters.map((param) => (
                  <Tag key={param} color="green">{param}</Tag>
                ))}
              </Space>
            </Card>

            <Card title="下发命令历史" style={{ marginTop: 16 }}>
              <Table
                columns={commandColumns}
                dataSource={commands}
                rowKey="id"
                pagination={false}
                size="small"
              />
            </Card>
          </Col>

          <Col span={12}>
            <Card 
              title="参数配置"
              extra={
                <Space>
                  <Button onClick={handlePreviewConfig}>预览适配结果</Button>
                  <Button type="primary" loading={loading} onClick={handleSubmitConfig}>
                    下发配置
                  </Button>
                </Space>
              }
            >
              {config.protocol_version.startsWith('v0') && (
                <div style={{ 
                  background: '#fffbe6', 
                  border: '1px solid #ffe58f', 
                  padding: 12, 
                  borderRadius: 4,
                  marginBottom: 16 
                }}>
                  <strong>⚠️ 老旧终端注意事项：</strong>
                  <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
                    <li>仅支持有限的配置参数</li>
                    <li>参数将被转换为短码格式传输</li>
                    <li>下发后请检查命令执行状态</li>
                  </ul>
                </div>
              )}

              <Form form={configForm} layout="vertical">
                {renderConfigFields()}
              </Form>
            </Card>
          </Col>
        </Row>
      )}

      <Modal
        title="配置适配预览"
        open={previewModalVisible}
        onCancel={() => setPreviewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setPreviewModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={800}
      >
        {adaptPreview && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <div>
              <h4>验证结果:</h4>
              {adaptPreview.valid ? (
                <Tag icon={<CheckCircleOutlined />} color="green">配置验证通过</Tag>
              ) : (
                <Tag icon={<CloseCircleOutlined />} color="red">{adaptPreview.message}</Tag>
              )}
            </div>

            {adaptPreview.original_config && (
              <div>
                <h4>原始配置:</h4>
                <Code style={{ display: 'block', padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                  {JSON.stringify(adaptPreview.original_config, null, 2)}
                </Code>
              </div>
            )}

            {adaptPreview.adapted_config && (
              <div>
                <h4>适配后配置 (将下发到终端):</h4>
                <Code style={{ display: 'block', padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                  {JSON.stringify(adaptPreview.adapted_config, null, 2)}
                </Code>
              </div>
            )}
          </Space>
        )}
      </Modal>
    </Space>
  )
}
