-- 数据库迁移脚本: 新增泄漏风险研判、统计报表、运维工单功能
-- 执行日期: 2025-01-01

-- ============================================
-- 1. 扩展设备表 - 新增协议版本和配置同步字段
-- ============================================
ALTER TABLE devices 
ADD COLUMN IF NOT EXISTS protocol_version VARCHAR(20) DEFAULT 'v1.0',
ADD COLUMN IF NOT EXISTS firmware_version VARCHAR(50),
ADD COLUMN IF NOT EXISTS config_version INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS last_config_sync TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS last_pressure FLOAT,
ADD COLUMN IF NOT EXISTS last_flow_rate FLOAT,
ADD COLUMN IF NOT EXISTS last_temperature FLOAT,
ADD COLUMN IF NOT EXISTS last_cumulative_flow FLOAT;

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_devices_protocol_version ON devices(protocol_version);
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);

-- ============================================
-- 2. 创建统计报表表
-- ============================================
CREATE TABLE IF NOT EXISTS statistics_reports (
    id SERIAL PRIMARY KEY,
    report_type VARCHAR(20) NOT NULL,
    period VARCHAR(20) NOT NULL,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    area_id INTEGER REFERENCES areas(id),
    pipeline_id INTEGER REFERENCES pipelines(id),
    device_count INTEGER DEFAULT 0,
    online_rate FLOAT,
    total_flow FLOAT,
    avg_pressure FLOAT,
    avg_temperature FLOAT,
    max_pressure FLOAT,
    min_pressure FLOAT,
    alert_count INTEGER DEFAULT 0,
    data_completeness FLOAT,
    summary TEXT,
    report_data JSON,
    generated_by VARCHAR(100),
    generated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_statistics_reports_period ON statistics_reports(period);
CREATE INDEX IF NOT EXISTS idx_statistics_reports_area ON statistics_reports(area_id);
CREATE INDEX IF NOT EXISTS idx_statistics_reports_pipeline ON statistics_reports(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_statistics_reports_generated_at ON statistics_reports(generated_at DESC);

-- ============================================
-- 3. 创建运维工单表
-- ============================================
CREATE TABLE IF NOT EXISTS work_orders (
    id SERIAL PRIMARY KEY,
    order_no VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL,
    priority VARCHAR(20) DEFAULT 'medium',
    status VARCHAR(20) DEFAULT 'pending',
    device_id INTEGER REFERENCES devices(id),
    alert_id INTEGER REFERENCES alerts(id),
    area_id INTEGER REFERENCES areas(id),
    assigned_to VARCHAR(100),
    created_by VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    deadline TIMESTAMPTZ,
    resolution TEXT,
    remarks TEXT,
    images JSON
);

-- 添加索引
CREATE INDEX IF NOT EXISTS idx_work_orders_order_no ON work_orders(order_no);
CREATE INDEX IF NOT EXISTS idx_work_orders_status ON work_orders(status);
CREATE INDEX IF NOT EXISTS idx_work_orders_priority ON work_orders(priority);
CREATE INDEX IF NOT EXISTS idx_work_orders_type ON work_orders(type);
CREATE INDEX IF NOT EXISTS idx_work_orders_device ON work_orders(device_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_alert ON work_orders(alert_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_area ON work_orders(area_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_assigned_to ON work_orders(assigned_to);
CREATE INDEX IF NOT EXISTS idx_work_orders_created_at ON work_orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_orders_deadline ON work_orders(deadline);

-- ============================================
-- 4. 扩展告警表 - 新增泄漏风险类型
-- ============================================
ALTER TABLE alerts 
ADD COLUMN IF NOT EXISTS alert_type VARCHAR(50) DEFAULT 'over_range';

-- 更新现有的告警类型注释
COMMENT ON COLUMN alerts.alert_type IS '告警类型: over_range(超限), under_range(低于下限), offline(离线), leak_risk(泄漏风险)';

-- ============================================
-- 5. 为现有表添加注释
-- ============================================
COMMENT ON TABLE statistics_reports IS '统计报表表 - 存储日/周/月统计数据';
COMMENT ON TABLE work_orders IS '运维工单表 - 存储设备检修和维护任务';

-- ============================================
-- 6. 插入示例数据 (可选)
-- ============================================
-- 可以根据需要插入一些初始数据用于测试

-- 迁移完成标记
INSERT INTO schema_migrations (version, name, applied_at)
VALUES ('002', 'add_leak_workorder_features', CURRENT_TIMESTAMP)
ON CONFLICT (version) DO NOTHING;
