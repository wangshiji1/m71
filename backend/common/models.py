from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, Text, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from .database import Base


class Area(Base):
    __tablename__ = "areas"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text)
    location = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    pipelines = relationship("Pipeline", back_populates="area")
    devices = relationship("Device", back_populates="area")


class Pipeline(Base):
    __tablename__ = "pipelines"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    area_id = Column(Integer, ForeignKey("areas.id"))
    description = Column(Text)
    diameter = Column(Float)
    length = Column(Float)
    material = Column(String(50))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    area = relationship("Area", back_populates="pipelines")
    devices = relationship("Device", back_populates="pipeline")


class Device(Base):
    __tablename__ = "devices"

    id = Column(Integer, primary_key=True, index=True)
    device_code = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    device_type = Column(String(50))
    protocol_version = Column(String(20), default="v1.0")
    firmware_version = Column(String(50))
    area_id = Column(Integer, ForeignKey("areas.id"))
    pipeline_id = Column(Integer, ForeignKey("pipelines.id"))
    location = Column(String(200))
    longitude = Column(Float)
    latitude = Column(Float)
    is_online = Column(Boolean, default=False)
    last_heartbeat = Column(DateTime(timezone=True))
    status = Column(String(20), default="inactive")
    config = Column(JSON)
    config_version = Column(Integer, default=1)
    last_config_sync = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    area = relationship("Area", back_populates="devices")
    pipeline = relationship("Pipeline", back_populates="devices")
    alert_rules = relationship("AlertRule", back_populates="device")
    alerts = relationship("Alert", back_populates="device")
    config_commands = relationship("DeviceConfigCommand", back_populates="device")


class AlertRule(Base):
    __tablename__ = "alert_rules"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"))
    parameter = Column(String(50), nullable=False)
    warning_low = Column(Float)
    warning_high = Column(Float)
    alarm_low = Column(Float)
    alarm_high = Column(Float)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    device = relationship("Device", back_populates="alert_rules")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"))
    alert_type = Column(String(50))
    level = Column(String(20))
    parameter = Column(String(50))
    value = Column(Float)
    threshold = Column(Float)
    message = Column(Text)
    status = Column(String(20), default="active")
    acknowledged = Column(Boolean, default=False)
    acknowledged_at = Column(DateTime(timezone=True))
    acknowledged_by = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    resolved_at = Column(DateTime(timezone=True))

    device = relationship("Device", back_populates="alerts")


class DeviceConfigCommand(Base):
    __tablename__ = "device_config_commands"

    id = Column(Integer, primary_key=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"))
    command_type = Column(String(50), nullable=False)
    config_data = Column(JSON)
    status = Column(String(20), default="pending")
    retry_count = Column(Integer, default=0)
    max_retries = Column(Integer, default=3)
    issued_at = Column(DateTime(timezone=True), server_default=func.now())
    executed_at = Column(DateTime(timezone=True))
    response = Column(JSON)
    error_message = Column(Text)
    created_by = Column(String(100))

    device = relationship("Device", back_populates="config_commands")


class StatisticsReport(Base):
    __tablename__ = "statistics_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_type = Column(String(20), nullable=False)
    period = Column(String(20), nullable=False)
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=False)
    area_id = Column(Integer, ForeignKey("areas.id"), nullable=True)
    pipeline_id = Column(Integer, ForeignKey("pipelines.id"), nullable=True)
    device_count = Column(Integer, default=0)
    online_rate = Column(Float)
    total_flow = Column(Float)
    avg_pressure = Column(Float)
    avg_temperature = Column(Float)
    max_pressure = Column(Float)
    min_pressure = Column(Float)
    alert_count = Column(Integer, default=0)
    data_completeness = Column(Float)
    summary = Column(Text)
    report_data = Column(JSON)
    generated_by = Column(String(100))
    generated_at = Column(DateTime(timezone=True), server_default=func.now())


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_no = Column(String(50), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text)
    type = Column(String(50), nullable=False)
    priority = Column(String(20), default="medium")
    status = Column(String(20), default="pending")
    device_id = Column(Integer, ForeignKey("devices.id"), nullable=True)
    alert_id = Column(Integer, ForeignKey("alerts.id"), nullable=True)
    area_id = Column(Integer, ForeignKey("areas.id"), nullable=True)
    assigned_to = Column(String(100))
    created_by = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    started_at = Column(DateTime(timezone=True))
    completed_at = Column(DateTime(timezone=True))
    deadline = Column(DateTime(timezone=True))
    resolution = Column(Text)
    remarks = Column(Text)
    images = Column(JSON)

    device = relationship("Device", foreign_keys=[device_id])
    alert = relationship("Alert", foreign_keys=[alert_id])
    area = relationship("Area", foreign_keys=[area_id])


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False)
    hashed_password = Column(String(200))
    full_name = Column(String(100))
    is_active = Column(Boolean, default=True)
    role = Column(String(20), default="user")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
