from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List, Dict, Any


class AreaBase(BaseModel):
    name: str
    description: Optional[str] = None
    location: Optional[str] = None


class AreaCreate(AreaBase):
    pass


class Area(AreaBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class PipelineBase(BaseModel):
    name: str
    area_id: int
    description: Optional[str] = None
    diameter: Optional[float] = None
    length: Optional[float] = None
    material: Optional[str] = None


class PipelineCreate(PipelineBase):
    pass


class Pipeline(PipelineBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class DeviceBase(BaseModel):
    device_code: str
    name: str
    device_type: Optional[str] = None
    area_id: Optional[int] = None
    pipeline_id: Optional[int] = None
    location: Optional[str] = None
    longitude: Optional[float] = None
    latitude: Optional[float] = None
    config: Optional[Dict[str, Any]] = None


class DeviceCreate(DeviceBase):
    pass


class DeviceUpdate(BaseModel):
    name: Optional[str] = None
    device_type: Optional[str] = None
    area_id: Optional[int] = None
    pipeline_id: Optional[int] = None
    location: Optional[str] = None
    longitude: Optional[float] = None
    latitude: Optional[float] = None
    config: Optional[Dict[str, Any]] = None
    status: Optional[str] = None


class Device(DeviceBase):
    id: int
    is_online: bool
    last_heartbeat: Optional[datetime] = None
    status: str
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SensorData(BaseModel):
    device_code: str
    timestamp: Optional[datetime] = None
    pressure: Optional[float] = None
    flow_rate: Optional[float] = None
    cumulative_flow: Optional[float] = None
    temperature: Optional[float] = None
    battery_voltage: Optional[float] = None


class AlertRuleBase(BaseModel):
    device_id: int
    parameter: str
    warning_low: Optional[float] = None
    warning_high: Optional[float] = None
    alarm_low: Optional[float] = None
    alarm_high: Optional[float] = None
    enabled: Optional[bool] = True


class AlertRuleCreate(AlertRuleBase):
    pass


class AlertRule(AlertRuleBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Alert(BaseModel):
    id: int
    device_id: int
    alert_type: str
    level: str
    parameter: str
    value: float
    threshold: float
    message: str
    status: str
    acknowledged: bool
    acknowledged_at: Optional[datetime] = None
    acknowledged_by: Optional[str] = None
    created_at: datetime
    resolved_at: Optional[datetime] = None
    device: Optional[Device] = None

    class Config:
        from_attributes = True


class AlertAcknowledge(BaseModel):
    acknowledged_by: str


class UserBase(BaseModel):
    username: str
    email: str
    full_name: Optional[str] = None
    role: Optional[str] = "user"


class UserCreate(UserBase):
    password: str


class User(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: Optional[str] = None


class QueryRange(BaseModel):
    start: datetime
    end: datetime
    device_code: Optional[str] = None
    area_id: Optional[int] = None
    pipeline_id: Optional[int] = None


class StatisticsResponse(BaseModel):
    total_devices: int
    online_devices: int
    offline_devices: int
    active_alerts: int
    today_alerts: int
    avg_pressure: float
    total_flow: float


class RealtimeData(BaseModel):
    device_code: str
    device_name: str
    pressure: float
    flow_rate: float
    cumulative_flow: float
    temperature: float
    timestamp: datetime
    is_online: bool
