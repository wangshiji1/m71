from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from common.database import get_db
from common import models
from common.leak_detection import leak_analyzer

router = APIRouter()


@router.get("/{device_code}")
def get_device_leak_risk(
    device_code: str,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(
        models.Device.device_code == device_code
    ).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")

    risk_data = leak_analyzer.get_risk_level(device_code)
    if not risk_data:
        return {
            "device_code": device_code,
            "device_name": device.name,
            "risk_score": 0,
            "risk_level": "low",
            "risk_factors": [],
            "analysis_time": datetime.now().isoformat(),
            "message": "数据不足，暂无法进行泄漏风险分析"
        }

    return {
        "device_code": device_code,
        "device_name": device.name,
        **risk_data
    }


@router.get("/")
def get_all_leak_risks(
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    min_risk_level: str = Query('low', enum=['low', 'medium', 'high', 'critical']),
    db: Session = Depends(get_db)
):
    query = db.query(models.Device)
    if area_id:
        query = query.filter(models.Device.area_id == area_id)
    if pipeline_id:
        query = query.filter(models.Device.pipeline_id == pipeline_id)

    devices = query.filter(models.Device.status == 'active').all()

    risk_level_order = {'low': 0, 'medium': 1, 'high': 2, 'critical': 3}
    min_level = risk_level_order.get(min_risk_level, 0)

    results = []
    for device in devices:
        risk_data = leak_analyzer.get_risk_level(device.device_code)
        if risk_data:
            current_level = risk_level_order.get(risk_data['risk_level'], 0)
            if current_level >= min_level:
                results.append({
                    "device_code": device.device_code,
                    "device_name": device.name,
                    "area_id": device.area_id,
                    "pipeline_id": device.pipeline_id,
                    **risk_data
                })

    results.sort(
        key=lambda x: risk_level_order.get(x['risk_level'], 0),
        reverse=True
    )

    return {
        "total": len(results),
        "by_level": {
            "critical": len([r for r in results if r['risk_level'] == 'critical']),
            "high": len([r for r in results if r['risk_level'] == 'high']),
            "medium": len([r for r in results if r['risk_level'] == 'medium']),
            "low": len([r for r in results if r['risk_level'] == 'low']),
        },
        "data": results
    }


@router.post("/analyze/{device_code}")
def analyze_device_leak_risk(
    device_code: str,
    pressure: float,
    flow_rate: float,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(
        models.Device.device_code == device_code
    ).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")

    result = leak_analyzer.analyze_leak_risk(device_code, pressure, flow_rate)

    return {
        "device_code": device_code,
        "device_name": device.name,
        **result
    }


@router.get("/trend/{device_code}")
def get_leak_risk_trend(
    device_code: str,
    hours: int = 24,
    db: Session = Depends(get_db)
):
    from common.influxdb_client import influxdb_manager
    from common.leak_detection import leak_analyzer

    device = db.query(models.Device).filter(
        models.Device.device_code == device_code
    ).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")

    flux_query = f'''
    from(bucket: "{influxdb_manager.bucket}")
        |> range(start: -{hours}h)
        |> filter(fn: (r) => r._measurement == "sensor_data")
        |> filter(fn: (r) => r.device_code == "{device_code}")
        |> filter(fn: (r) => r._field == "pressure" or r._field == "flow_rate")
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> keep(columns: ["_time", "pressure", "flow_rate"])
        |> sort(columns: ["_time"])
        |> limit(n: 100)
    '''

    try:
        result = influxdb_manager.query(flux_query)
        trend_data = []
        current_risk = leak_analyzer.get_risk_level(device_code)

        for table in result:
            for record in table.records:
                pressure = record.values.get('pressure')
                flow_rate = record.values.get('flow_rate')
                if pressure and flow_rate:
                    risk = leak_analyzer.analyze_leak_risk(device_code, pressure, flow_rate)
                    trend_data.append({
                        "time": record.get_time().isoformat(),
                        "pressure": pressure,
                        "flow_rate": flow_rate,
                        "risk_score": risk['risk_score'],
                        "risk_level": risk['risk_level']
                    })

        return {
            "device_code": device_code,
            "device_name": device.name,
            "current_risk": current_risk,
            "trend": trend_data[-50:]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"查询失败: {str(e)}")
