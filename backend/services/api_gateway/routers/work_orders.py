from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
import logging
import uuid

from common.database import get_db
from common import models

router = APIRouter()
logger = logging.getLogger(__name__)


def generate_order_no() -> str:
    date_str = datetime.now().strftime('%Y%m%d')
    unique_str = str(uuid.uuid4().hex[:6]).upper()
    return f"WO-{date_str}-{unique_str}"


@router.get("/")
def get_work_orders(
    status: Optional[str] = Query(None, enum=['pending', 'assigned', 'in_progress', 'completed', 'cancelled']),
    priority: Optional[str] = Query(None, enum=['low', 'medium', 'high', 'urgent']),
    type: Optional[str] = None,
    area_id: Optional[int] = None,
    assigned_to: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    query = db.query(models.WorkOrder)
    
    if status:
        query = query.filter(models.WorkOrder.status == status)
    if priority:
        query = query.filter(models.WorkOrder.priority == priority)
    if type:
        query = query.filter(models.WorkOrder.type == type)
    if area_id:
        query = query.filter(models.WorkOrder.area_id == area_id)
    if assigned_to:
        query = query.filter(models.WorkOrder.assigned_to == assigned_to)
    
    total = query.count()
    orders = query.order_by(
        models.WorkOrder.created_at.desc()
    ).offset(skip).limit(limit).all()
    
    result = []
    for order in orders:
        device_name = order.device.name if order.device else None
        alert_info = None
        if order.alert:
            alert_info = {
                "id": order.alert.id,
                "level": order.alert.level,
                "message": order.alert.message
            }
        
        result.append({
            "id": order.id,
            "order_no": order.order_no,
            "title": order.title,
            "description": order.description,
            "type": order.type,
            "priority": order.priority,
            "status": order.status,
            "device_id": order.device_id,
            "device_name": device_name,
            "alert_id": order.alert_id,
            "alert_info": alert_info,
            "area_id": order.area_id,
            "area_name": order.area.name if order.area else None,
            "assigned_to": order.assigned_to,
            "created_by": order.created_by,
            "created_at": order.created_at,
            "started_at": order.started_at,
            "completed_at": order.completed_at,
            "deadline": order.deadline,
            "resolution": order.resolution
        })
    
    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "data": result
    }


@router.get("/{order_id}")
def get_work_order_detail(
    order_id: int,
    db: Session = Depends(get_db)
):
    order = db.query(models.WorkOrder).filter(
        models.WorkOrder.id == order_id
    ).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="工单不存在")
    
    device_name = order.device.name if order.device else None
    alert_info = None
    if order.alert:
        alert_info = {
            "id": order.alert.id,
            "level": order.alert.level,
            "message": order.alert.message,
            "parameter": order.alert.parameter,
            "value": order.alert.value,
            "threshold": order.alert.threshold
        }
    
    return {
        "id": order.id,
        "order_no": order.order_no,
        "title": order.title,
        "description": order.description,
        "type": order.type,
        "priority": order.priority,
        "status": order.status,
        "device_id": order.device_id,
        "device_name": device_name,
        "alert_id": order.alert_id,
        "alert_info": alert_info,
        "area_id": order.area_id,
        "area_name": order.area.name if order.area else None,
        "assigned_to": order.assigned_to,
        "created_by": order.created_by,
        "created_at": order.created_at,
        "started_at": order.started_at,
        "completed_at": order.completed_at,
        "deadline": order.deadline,
        "resolution": order.resolution,
        "remarks": order.remarks,
        "images": order.images
    }


@router.post("/")
def create_work_order(
    order_data: Dict[str, Any],
    db: Session = Depends(get_db)
):
    try:
        deadline_days = order_data.get('deadline_days', 3)
        deadline = datetime.now() + timedelta(days=deadline_days)
        
        order = models.WorkOrder(
            order_no=generate_order_no(),
            title=order_data['title'],
            description=order_data.get('description', ''),
            type=order_data.get('type', 'maintenance'),
            priority=order_data.get('priority', 'medium'),
            status=order_data.get('status', 'pending'),
            device_id=order_data.get('device_id'),
            alert_id=order_data.get('alert_id'),
            area_id=order_data.get('area_id'),
            assigned_to=order_data.get('assigned_to'),
            created_by=order_data.get('created_by', 'system'),
            deadline=deadline,
            remarks=order_data.get('remarks'),
            images=order_data.get('images')
        )
        
        db.add(order)
        db.commit()
        db.refresh(order)
        
        logger.info(f"工单已创建: {order.order_no}")
        
        return {
            "id": order.id,
            "order_no": order.order_no,
            "status": order.status,
            "message": "工单创建成功"
        }
    except KeyError as e:
        raise HTTPException(status_code=400, detail=f"缺少必填字段: {e}")
    except Exception as e:
        logger.error(f"创建工单失败: {e}")
        raise HTTPException(status_code=500, detail="创建工单失败")


@router.post("/from-alert/{alert_id}")
def create_work_order_from_alert(
    alert_id: int,
    order_data: Dict[str, Any] = {},
    db: Session = Depends(get_db)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="告警不存在")
    
    device = db.query(models.Device).filter(models.Device.id == alert.device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="关联设备不存在")
    
    priority_map = {
        'warning': 'high',
        'alarm': 'urgent'
    }
    
    type_map = {
        'over_range': 'parameter_adjustment',
        'under_range': 'parameter_adjustment',
        'offline': 'device_repair',
        'leak_risk': 'leak_inspection'
    }
    
    deadline_days_map = {
        'low': 7,
        'medium': 3,
        'high': 1,
        'urgent': 0.5
    }
    
    priority = priority_map.get(alert.level, 'medium')
    order_type = type_map.get(alert.alert_type, 'inspection')
    deadline_days = deadline_days_map.get(priority, 3)
    deadline = datetime.now() + timedelta(days=deadline_days)
    
    device_info = f"{device.name}({device.device_code})"
    title = order_data.get('title', f"{alert.level.upper()}-{device_info}-{alert.parameter}异常")
    
    description_parts = [
        f"告警来源: {alert.message}",
        f"设备: {device_info}",
        f"告警参数: {alert.parameter}",
        f"当前值: {alert.value}, 阈值: {alert.threshold}",
        f"告警时间: {alert.created_at}"
    ]
    description = "\n".join(description_parts)
    
    order = models.WorkOrder(
        order_no=generate_order_no(),
        title=title,
        description=description,
        type=order_type,
        priority=priority,
        status=order_data.get('status', 'pending'),
        device_id=alert.device_id,
        alert_id=alert_id,
        area_id=device.area_id,
        assigned_to=order_data.get('assigned_to'),
        created_by=order_data.get('created_by', 'system'),
        deadline=deadline
    )
    
    db.add(order)
    db.commit()
    db.refresh(order)
    
    logger.info(f"已从告警 {alert_id} 创建工单: {order.order_no}")
    
    return {
        "id": order.id,
        "order_no": order.order_no,
        "title": order.title,
        "priority": order.priority,
        "deadline": order.deadline,
        "message": "工单创建成功"
    }


@router.put("/{order_id}/status")
def update_work_order_status(
    order_id: int,
    status_data: Dict[str, Any],
    db: Session = Depends(get_db)
):
    order = db.query(models.WorkOrder).filter(
        models.WorkOrder.id == order_id
    ).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="工单不存在")
    
    new_status = status_data.get('status')
    valid_statuses = ['pending', 'assigned', 'in_progress', 'completed', 'cancelled']
    
    if new_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"无效的状态: {new_status}")
    
    order.status = new_status
    
    if new_status == 'in_progress' and not order.started_at:
        order.started_at = datetime.now()
    
    if new_status == 'completed':
        order.completed_at = datetime.now()
        order.resolution = status_data.get('resolution', order.resolution)
    
    order.assigned_to = status_data.get('assigned_to', order.assigned_to)
    order.remarks = status_data.get('remarks', order.remarks)
    
    db.commit()
    
    return {
        "id": order.id,
        "order_no": order.order_no,
        "status": order.status,
        "message": "工单状态更新成功"
    }


@router.put("/{order_id}")
def update_work_order(
    order_id: int,
    order_data: Dict[str, Any],
    db: Session = Depends(get_db)
):
    order = db.query(models.WorkOrder).filter(
        models.WorkOrder.id == order_id
    ).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="工单不存在")
    
    updatable_fields = [
        'title', 'description', 'type', 'priority', 'assigned_to',
        'deadline', 'resolution', 'remarks', 'images'
    ]
    
    for field in updatable_fields:
        if field in order_data:
            setattr(order, field, order_data[field])
    
    db.commit()
    
    return {
        "id": order.id,
        "order_no": order.order_no,
        "message": "工单更新成功"
    }


@router.get("/statistics/summary")
def get_work_order_statistics(
    db: Session = Depends(get_db)
):
    from sqlalchemy import func
    
    status_stats = db.query(
        models.WorkOrder.status,
        func.count(models.WorkOrder.id)
    ).group_by(models.WorkOrder.status).all()
    
    priority_stats = db.query(
        models.WorkOrder.priority,
        func.count(models.WorkOrder.id)
    ).group_by(models.WorkOrder.priority).all()
    
    today = datetime.now().date()
    today_count = db.query(models.WorkOrder).filter(
        func.date(models.WorkOrder.created_at) == today
    ).count()
    
    overdue_count = db.query(models.WorkOrder).filter(
        models.WorkOrder.status.notin_(['completed', 'cancelled']),
        models.WorkOrder.deadline < datetime.now()
    ).count()
    
    return {
        "by_status": {status: count for status, count in status_stats},
        "by_priority": {priority: count for priority, count in priority_stats},
        "today_created": today_count,
        "overdue": overdue_count
    }
