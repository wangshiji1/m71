from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime, timedelta

from common.database import get_db
from common import models, schemas
from common.influxdb_client import influxdb_manager
from common.redis_client import redis_manager

router = APIRouter()


@router.post("/ingest")
async def ingest_data(
    sensor_data: schemas.SensorData,
    db: Session = Depends(get_db)
):
    from common.utils import check_data_validity, data_filter
    
    device = db.query(models.Device).filter(
        models.Device.device_code == sensor_data.device_code
    ).first()
    if not device:
        return {"status": "error", "message": f"设备 {sensor_data.device_code} 不存在"}
    
    data_dict = sensor_data.dict()
    is_valid, msg = check_data_validity(data_dict)
    if not is_valid:
        return {"status": "filtered", "message": msg}
    
    fields = {}
    if sensor_data.pressure is not None:
        fields["pressure"] = data_filter.filter(
            sensor_data.device_code, "pressure", sensor_data.pressure
        )
    if sensor_data.flow_rate is not None:
        fields["flow_rate"] = data_filter.filter(
            sensor_data.device_code, "flow_rate", sensor_data.flow_rate
        )
    if sensor_data.cumulative_flow is not None:
        fields["cumulative_flow"] = sensor_data.cumulative_flow
    if sensor_data.temperature is not None:
        fields["temperature"] = data_filter.filter(
            sensor_data.device_code, "temperature", sensor_data.temperature
        )
    if sensor_data.battery_voltage is not None:
        fields["battery_voltage"] = sensor_data.battery_voltage
    
    if fields:
        tags = {
            "device_code": sensor_data.device_code,
            "area_id": str(device.area_id) if device.area_id else "unknown",
            "pipeline_id": str(device.pipeline_id) if device.pipeline_id else "unknown"
        }
        
        influxdb_manager.write_point(
            measurement="sensor_data",
            tags=tags,
            fields=fields,
            time=sensor_data.timestamp or datetime.now()
        )
        
        cache_data = {
            "device_code": sensor_data.device_code,
            "device_name": device.name,
            **fields,
            "timestamp": (sensor_data.timestamp or datetime.now()).isoformat()
        }
        await redis_manager.set(f"realtime:{sensor_data.device_code}", cache_data, expire=300)
        
        device.is_online = True
        device.last_heartbeat = datetime.now()
        db.commit()
        
        await redis_manager.publish("sensor_data", cache_data)
        
        return {"status": "success", "message": "数据已接收"}
    
    return {"status": "no_data", "message": "没有有效数据"}


@router.get("/realtime")
async def get_realtime_data(
    device_code: Optional[str] = None,
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.Device)
    if device_code:
        query = query.filter(models.Device.device_code == device_code)
    if area_id:
        query = query.filter(models.Device.area_id == area_id)
    if pipeline_id:
        query = query.filter(models.Device.pipeline_id == pipeline_id)
    
    devices = query.all()
    result = []
    
    for device in devices:
        cache_key = f"realtime:{device.device_code}"
        cached = await redis_manager.get(cache_key)
        import json
        if cached:
            data = json.loads(cached)
            data["is_online"] = device.is_online
            result.append(data)
        else:
            result.append({
                "device_code": device.device_code,
                "device_name": device.name,
                "pressure": 0,
                "flow_rate": 0,
                "cumulative_flow": 0,
                "temperature": 0,
                "timestamp": None,
                "is_online": device.is_online
            })
    
    return result


@router.get("/history")
async def get_history_data(
    device_code: str,
    start: Optional[str] = None,
    end: Optional[str] = None,
    window: str = "1h"
):
    if not start:
        start = f"-{window}"
    if not end:
        end = "now()"
    
    flux_query = f'''
    from(bucket: "{influxdb_manager.bucket}")
        |> range(start: {start}, stop: {end})
        |> filter(fn: (r) => r._measurement == "sensor_data")
        |> filter(fn: (r) => r.device_code == "{device_code}")
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> keep(columns: ["_time", "pressure", "flow_rate", "cumulative_flow", "temperature"])
        |> sort(columns: ["_time"])
    '''
    
    try:
        result = influxdb_manager.query(flux_query)
        data = []
        for table in result:
            for record in table.records:
                data.append({
                    "timestamp": record.get_time().isoformat(),
                    "pressure": record.values.get("pressure"),
                    "flow_rate": record.values.get("flow_rate"),
                    "cumulative_flow": record.values.get("cumulative_flow"),
                    "temperature": record.values.get("temperature")
                })
        return data
    except Exception as e:
        return {"error": str(e), "data": []}


@router.get("/statistics")
async def get_data_statistics(
    device_code: Optional[str] = None,
    area_id: Optional[int] = None,
    period: str = "24h"
):
    start_time = f"-{period}"
    
    device_filter = ""
    if device_code:
        device_filter = f'and r.device_code == "{device_code}"'
    if area_id:
        device_filter = f'and r.area_id == "{area_id}"'
    
    queries = {}
    for param in ["pressure", "flow_rate", "temperature"]:
        flux_query = f'''
        from(bucket: "{influxdb_manager.bucket}")
            |> range(start: {start_time})
            |> filter(fn: (r) => r._measurement == "sensor_data" {device_filter})
            |> filter(fn: (r) => r._field == "{param}")
            |> mean()
        '''
        try:
            result = influxdb_manager.query(flux_query)
            value = 0
            for table in result:
                for record in table.records:
                    value = record.get_value() or 0
            queries[param] = round(value, 2)
        except:
            queries[param] = 0
    
    return queries
