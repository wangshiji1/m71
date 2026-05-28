# API 接口文档

## 基础信息

- Base URL: `http://localhost:8000`
- 认证方式: Bearer Token

## 认证接口

### 获取访问令牌

```
POST /token
Content-Type: application/x-www-form-urlencoded
```

请求体：
```
username=admin&password=admin123
```

响应：
```json
{
  "access_token": "eyJhbG...",
  "token_type": "bearer"
}
```

## 区域管理

### 获取所有区域

```
GET /api/areas
Authorization: Bearer <token>
```

### 获取单个区域

```
GET /api/areas/{id}
```

### 创建区域

```
POST /api/areas
Content-Type: application/json

{
  "name": "东区",
  "description": "东部工业园区",
  "location": "城市东部工业区"
}
```

### 更新区域

```
PUT /api/areas/{id}
Content-Type: application/json
```

### 删除区域

```
DELETE /api/areas/{id}
```

### 获取区域统计信息

```
GET /api/areas/{id}/statistics
```

响应示例：
```json
{
  "area_id": 1,
  "area_name": "东区",
  "total_devices": 12,
  "online_devices": 10,
  "offline_devices": 2,
  "active_alerts": 3,
  "pipelines_count": 2
}
```

## 管线管理

### 获取所有管线

```
GET /api/pipelines?area_id={area_id}
```

### 获取单条管线

```
GET /api/pipelines/{id}
```

### 创建管线

```
POST /api/pipelines
Content-Type: application/json

{
  "name": "东干线",
  "area_id": 1,
  "diameter": 500,
  "length": 15.5,
  "material": "PE"
}
```

### 更新管线

```
PUT /api/pipelines/{id}
```

### 删除管线

```
DELETE /api/pipelines/{id}
```

### 获取管线设备

```
GET /api/pipelines/{id}/devices
```

## 设备管理

### 获取所有设备

```
GET /api/devices?area_id={area_id}&pipeline_id={pipeline_id}&is_online={true|false}
```

### 获取单个设备

```
GET /api/devices/{id}
```

### 按设备编码获取

```
GET /api/devices/code/{device_code}
```

### 创建设备

```
POST /api/devices
Content-Type: application/json

{
  "device_code": "DEV0001",
  "name": "东干线首端监测站",
  "device_type": "multi_sensor",
  "area_id": 1,
  "pipeline_id": 1,
  "location": "东干线起点位置",
  "longitude": 116.397,
  "latitude": 39.908,
  "status": "active"
}
```

### 更新设备

```
PUT /api/devices/{id}
```

### 删除设备

```
DELETE /api/devices/{id}
```

### 设备心跳

```
POST /api/devices/{id}/heartbeat
```

## 数据接口

### 数据上报

```
POST /api/data/ingest
Content-Type: application/json

{
  "device_code": "DEV0001",
  "pressure": 0.52,
  "flow_rate": 45.5,
  "cumulative_flow": 5678.2,
  "temperature": 23.5,
  "battery_voltage": 3.65
}
```

响应：
```json
{
  "status": "success",
  "message": "数据已接收"
}
```

### 获取实时数据

```
GET /api/data/realtime?device_code={code}&area_id={id}&pipeline_id={id}
```

响应示例：
```json
[
  {
    "device_code": "DEV0001",
    "device_name": "东干线首端监测站",
    "pressure": 0.52,
    "flow_rate": 45.5,
    "cumulative_flow": 5678.2,
    "temperature": 23.5,
    "timestamp": "2024-01-01T12:00:00",
    "is_online": true
  }
]
```

### 获取历史数据

```
GET /api/data/history?device_code={code}&start=-24h&end=now()&window=1h
```

参数：
- `device_code`: 设备编码（必填）
- `start`: 开始时间（默认-1h）
- `end`: 结束时间（默认now()）
- `window`: 时间窗口

### 获取数据统计

```
GET /api/data/statistics?device_code={code}&area_id={id}&period=24h
```

响应示例：
```json
{
  "pressure": 0.45,
  "flow_rate": 52.3,
  "temperature": 24.5
}
```

## 告警管理

### 获取告警列表

```
GET /api/alerts?status={active|resolved}&level={warning|alarm}&device_id={id}
```

### 获取单个告警

```
GET /api/alerts/{id}
```

### 确认告警

```
POST /api/alerts/{id}/acknowledge
Content-Type: application/json

{
  "acknowledged_by": "操作员A"
}
```

### 处理告警

```
POST /api/alerts/{id}/resolve
```

## 告警规则

### 获取告警规则

```
GET /api/alerts/rules?device_id={id}
```

### 创建告警规则

```
POST /api/alerts/rules
Content-Type: application/json

{
  "device_id": 1,
  "parameter": "pressure",
  "warning_low": 0.15,
  "warning_high": 0.6,
  "alarm_low": 0.1,
  "alarm_high": 0.8,
  "enabled": true
}
```

### 更新告警规则

```
PUT /api/alerts/rules/{id}
```

### 删除告警规则

```
DELETE /api/alerts/rules/{id}
```

## 系统统计

### 获取概览统计

```
GET /api/statistics
```

响应示例：
```json
{
  "total_devices": 50,
  "online_devices": 45,
  "offline_devices": 5,
  "active_alerts": 8,
  "today_alerts": 15,
  "avg_pressure": 0.45,
  "total_flow": 125678.5
}
```

## 数据说明

### 监测参数

| 参数 | 说明 | 单位 | 正常范围 |
|------|------|------|----------|
| pressure | 管道压力 | MPa | 0.2 ~ 0.6 |
| flow_rate | 瞬时流量 | m³/h | 0 ~ 100 |
| cumulative_flow | 累计流量 | m³ | - |
| temperature | 介质温度 | ℃ | 5 ~ 45 |

### 告警级别

| 级别 | 说明 | 处理要求 |
|------|------|----------|
| warning | 预警 | 关注，计划处理 |
| alarm | 严重告警 | 立即处理 |

### 设备状态

| 状态 | 说明 |
|------|------|
| active | 正常运行 |
| inactive | 已停用 |
| fault | 故障 |

## MQTT 数据上报（可选）

如果现场终端支持 MQTT，可使用以下配置：

- Broker: `mqtt://your-broker:1883`
- Topic: `pipeline/sensor/{device_code}`
- 消息格式：

```json
{
  "device_code": "DEV0001",
  "timestamp": "2024-01-01T12:00:00Z",
  "data": {
    "pressure": 0.52,
    "flow_rate": 45.5,
    "temperature": 23.5
  }
}
```
