from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
from dateutil.relativedelta import relativedelta
import logging

from common.database import get_db
from common import models
from common.influxdb_client import influxdb_manager

router = APIRouter()
logger = logging.getLogger(__name__)


def generate_report(period: str, area_id: Optional[int] = None, 
                    pipeline_id: Optional[int] = None) -> Dict[str, Any]:
    now = datetime.now()
    
    if period == 'daily':
        start_date = now - timedelta(days=1)
        date_format = '%Y-%m-%d'
    elif period == 'weekly':
        start_date = now - timedelta(weeks=1)
        date_format = '%Y-%m-%d'
    elif period == 'monthly':
        start_date = now - relativedelta(months=1)
        date_format = '%Y-%m'
    else:
        raise ValueError(f"不支持的周期类型: {period}")

    db = next(get_db())
    
    try:
        device_query = db.query(models.Device)
        if area_id:
            device_query = device_query.filter(models.Device.area_id == area_id)
        if pipeline_id:
            device_query = device_query.filter(models.Device.pipeline_id == pipeline_id)
        
        devices = device_query.filter(models.Device.status == 'active').all()
        device_codes = [d.device_code for d in devices]
        device_ids = [d.id for d in devices]
        
        total_devices = len(devices)
        online_devices = sum(1 for d in devices if d.is_online)
        online_rate = (online_devices / total_devices * 100) if total_devices > 0 else 0
        
        start_str = start_date.strftime('%Y-%m-%dT%H:%M:%SZ')
        device_filter = ''
        if device_codes:
            device_filter = f'and r.device_code =~ /({"|".join(device_codes)})/'
        
        flux_query = f'''
        from(bucket: "{influxdb_manager.bucket}")
            |> range(start: {start_str})
            |> filter(fn: (r) => r._measurement == "sensor_data" {device_filter})
            |> keep(columns: ["_time", "_field", "_value", "device_code"])
        '''
        
        avg_pressure = 0
        avg_temperature = 0
        total_flow = 0
        max_pressure = 0
        min_pressure = float('inf')
        data_points = 0
        
        try:
            result = influxdb_manager.query(flux_query)
            pressure_values = []
            temp_values = []
            flow_values = []
            
            for table in result:
                for record in table.records:
                    field = record.get_field()
                    value = record.get_value()
                    
                    if field == 'pressure' and value is not None:
                        pressure_values.append(value)
                    elif field == 'temperature' and value is not None:
                        temp_values.append(value)
                    elif field == 'cumulative_flow' and value is not None:
                        flow_values.append(value)
                    
                    data_points += 1
            
            if pressure_values:
                avg_pressure = sum(pressure_values) / len(pressure_values)
                max_pressure = max(pressure_values)
                min_pressure = min(pressure_values)
            
            if temp_values:
                avg_temperature = sum(temp_values) / len(temp_values)
            
            if flow_values:
                total_flow = max(flow_values) - min(flow_values) if len(flow_values) > 1 else flow_values[0]
            
        except Exception as e:
            logger.error(f"InfluxDB查询失败: {e}")
        
        alert_query = db.query(models.Alert).filter(
            models.Alert.device_id.in_(device_ids),
            models.Alert.created_at >= start_date
        )
        alert_count = alert_query.count()
        
        expected_points = total_devices * 24 * 60 * 30
        data_completeness = (data_points / expected_points * 100) if expected_points > 0 else 0
        
        summary_parts = []
        if online_rate < 90:
            summary_parts.append(f"设备在线率偏低 ({online_rate:.1f}%)")
        if alert_count > 10:
            summary_parts.append(f"告警数量较多 ({alert_count} 次)")
        if data_completeness < 80:
            summary_parts.append(f"数据完整性不足 ({data_completeness:.1f}%)")
        
        if not summary_parts:
            summary_parts.append("运行状况良好")
        
        summary = "；".join(summary_parts)
        
        area_name = None
        pipeline_name = None
        if area_id:
            area = db.query(models.Area).filter(models.Area.id == area_id).first()
            if area:
                area_name = area.name
        if pipeline_id:
            pipeline = db.query(models.Pipeline).filter(models.Pipeline.id == pipeline_id).first()
            if pipeline:
                pipeline_name = pipeline.name
        
        return {
            "report_type": "statistics",
            "period": period,
            "start_date": start_date.isoformat(),
            "end_date": now.isoformat(),
            "area_id": area_id,
            "area_name": area_name,
            "pipeline_id": pipeline_id,
            "pipeline_name": pipeline_name,
            "device_count": total_devices,
            "online_rate": round(online_rate, 2),
            "total_flow": round(total_flow, 2),
            "avg_pressure": round(avg_pressure, 4),
            "avg_temperature": round(avg_temperature, 2),
            "max_pressure": round(max_pressure, 4) if max_pressure > 0 else 0,
            "min_pressure": round(min_pressure, 4) if min_pressure != float('inf') else 0,
            "alert_count": alert_count,
            "data_completeness": round(data_completeness, 2),
            "summary": summary,
            "report_data": {
                "period_label": start_date.strftime(date_format) + " ~ " + now.strftime(date_format)
            }
        }
        
    finally:
        db.close()


@router.post("/generate")
def generate_statistics_report(
    period: str = Query('daily', enum=['daily', 'weekly', 'monthly']),
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    try:
        report_data = generate_report(period, area_id, pipeline_id)
        
        report = models.StatisticsReport(
            report_type=report_data["report_type"],
            period=report_data["period"],
            start_date=datetime.fromisoformat(report_data["start_date"].replace('Z', '+00:00')),
            end_date=datetime.fromisoformat(report_data["end_date"].replace('Z', '+00:00')),
            area_id=area_id,
            pipeline_id=pipeline_id,
            device_count=report_data["device_count"],
            online_rate=report_data["online_rate"],
            total_flow=report_data["total_flow"],
            avg_pressure=report_data["avg_pressure"],
            avg_temperature=report_data["avg_temperature"],
            max_pressure=report_data["max_pressure"],
            min_pressure=report_data["min_pressure"],
            alert_count=report_data["alert_count"],
            data_completeness=report_data["data_completeness"],
            summary=report_data["summary"],
            report_data=report_data,
            generated_by="system"
        )
        
        db.add(report)
        db.commit()
        db.refresh(report)
        
        return {
            "id": report.id,
            **report_data
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"生成报表失败: {e}")
        raise HTTPException(status_code=500, detail="生成报表失败")


@router.get("/")
def get_statistics_reports(
    period: Optional[str] = Query(None, enum=['daily', 'weekly', 'monthly']),
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    query = db.query(models.StatisticsReport)
    
    if period:
        query = query.filter(models.StatisticsReport.period == period)
    if area_id:
        query = query.filter(models.StatisticsReport.area_id == area_id)
    if pipeline_id:
        query = query.filter(models.StatisticsReport.pipeline_id == pipeline_id)
    if start_date:
        query = query.filter(models.StatisticsReport.start_date >= datetime.fromisoformat(start_date))
    if end_date:
        query = query.filter(models.StatisticsReport.end_date <= datetime.fromisoformat(end_date))
    
    total = query.count()
    reports = query.order_by(
        models.StatisticsReport.generated_at.desc()
    ).offset(skip).limit(limit).all()
    
    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "data": reports
    }


@router.get("/{report_id}")
def get_report_detail(
    report_id: int,
    db: Session = Depends(get_db)
):
    report = db.query(models.StatisticsReport).filter(
        models.StatisticsReport.id == report_id
    ).first()
    
    if not report:
        raise HTTPException(status_code=404, detail="报表不存在")
    
    return report


@router.get("/summary/{period}")
def get_period_summary(
    period: str = Query(..., enum=['daily', 'weekly', 'monthly']),
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    report = generate_report(period, area_id, pipeline_id)
    return report
