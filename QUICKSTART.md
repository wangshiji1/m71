# 快速开始指南

## 系统要求

- Python 3.10+
- Node.js 18+
- PostgreSQL 13+ （或使用 Docker）
- InfluxDB 2.7+ （或使用 Docker）
- Redis 7+ （或使用 Docker）

## 方案一：Docker 一键启动（推荐）

### 1. 启动所有服务

```bash
docker-compose up -d
```

### 2. 初始化演示数据

```bash
docker exec -it pipeline-api-gateway python scripts/init_demo_data.py
```

### 3. 访问系统

- API 文档：http://localhost:8000/docs
- 前端页面：http://localhost:3000
- 默认账号：admin / admin123

## 方案二：本地开发模式

### 1. 启动数据库服务

使用 Docker 启动依赖服务：

```bash
docker-compose up -d postgres influxdb redis
```

### 2. 配置环境变量

```bash
cd backend
cp .env.example .env
# 编辑 .env 文件，配置数据库连接
```

### 3. 安装后端依赖

```bash
cd backend
pip install -r requirements.txt
```

### 4. 初始化数据库和演示数据

```bash
cd backend
set PYTHONPATH=%cd%
python scripts/init_demo_data.py
```

### 5. 启动后端服务

```bash
# 启动 API 网关
set PYTHONPATH=%cd%
uvicorn services.api-gateway.main:app --reload --port 8000

# 新终端启动数据采集服务
set PYTHONPATH=%cd%
python services/data-collector/main.py

# 新终端启动告警服务
set PYTHONPATH=%cd%
python services/alert-service/main.py
```

### 6. 安装前端依赖并启动

```bash
cd frontend
npm install
npm run dev
```

## 快速验证

### 1. 检查 API 健康状态

访问 http://localhost:8000/health

### 2. 获取访问令牌

```bash
curl -X POST "http://localhost:8000/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=admin&password=admin123"
```

### 3. 查看统计数据

```bash
curl "http://localhost:8000/api/statistics" \
  -H "Authorization: Bearer <your-token>"
```

### 4. 上报模拟数据

```bash
curl -X POST "http://localhost:8000/api/data/ingest" \
  -H "Content-Type: application/json" \
  -d '{
    "device_code": "DEV0001",
    "pressure": 0.52,
    "flow_rate": 45.5,
    "cumulative_flow": 5678.2,
    "temperature": 23.5
  }'
```

## 项目结构说明

```
├── backend/                    # 后端微服务
│   ├── common/                 # 公共模块
│   │   ├── config.py          # 配置管理
│   │   ├── database.py        # 数据库连接
│   │   ├── models.py          # 数据模型
│   │   ├── schemas.py         # Pydantic 模式
│   │   ├── influxdb_client.py # InfluxDB 客户端
│   │   ├── redis_client.py    # Redis 客户端
│   │   └── utils.py           # 工具函数
│   ├── services/
│   │   ├── api-gateway/       # API 网关
│   │   ├── data-collector/    # 数据采集服务
│   │   └── alert-service/     # 告警服务
│   └── scripts/
│       └── init_demo_data.py  # 演示数据初始化
├── frontend/                   # 前端应用
│   ├── src/
│   │   ├── pages/             # 页面组件
│   │   │   ├── Dashboard.tsx  # 总览大屏
│   │   │   ├── AreaDetail.tsx # 分区详情
│   │   │   └── ConfigPanel.tsx # 参数配置
│   │   ├── services/
│   │   │   └── api.ts         # API 服务
│   │   └── types/
│   │       └── index.ts       # 类型定义
│   └── package.json
└── docker-compose.yml         # Docker 编排
```

## 默认测试账号

- 用户名：admin
- 密码：admin123

## 常见问题

### 1. Python 模块导入错误

确保设置了 `PYTHONPATH` 环境变量：

```bash
set PYTHONPATH=/path/to/backend
```

### 2. 数据库连接失败

检查 PostgreSQL、InfluxDB、Redis 服务是否正常启动，以及 `.env` 文件中的配置是否正确。

### 3. 前端无法连接后端

检查 Vite 配置中的代理设置，确保后端服务端口正确。

### 4. 没有实时数据显示

确保数据采集服务正在运行，或者手动调用 `/api/data/ingest` 接口上报数据。
