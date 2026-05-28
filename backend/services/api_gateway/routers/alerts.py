from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from common.database import get_db
from common import models, schemas
from common.exceptions import AlertNotFound, DeviceNotFound

router = APIRouter()


@router.get("/", response_model=List[schemas.Alert])
def get_alerts(
    status: Optional[str] = None,
    level: Optional[str] = None,
    device_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(models.Alert)
    if status:
        query = query.filter(models.Alert.status == status)
    if level:
        query = query.filter(models.Alert.level == level)
    if device_id:
        query = query.filter(models.Alert.device_id == device_id)
    
    alerts = query.order_by(models.Alert.created_at.desc()).offset(skip).limit(limit).all()
    return alerts


@router.get("/{alert_id}", response_model=schemas.Alert)
def get_alert(
    alert_id: int,
    db: Session = Depends(get_db)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise AlertNotFound(alert_id)
    return alert


@router.post("/{alert_id}/acknowledge", response_model=schemas.Alert)
def acknowledge_alert(
    alert_id: int,
    ack: schemas.AlertAcknowledge,
    db: Session = Depends(get_db)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise AlertNotFound(alert_id)
    
    alert.acknowledged = True
    alert.acknowledged_at = datetime.now()
    alert.acknowledged_by = ack.acknowledged_by
    db.commit()
    db.refresh(alert)
    return alert


@router.post("/{alert_id}/resolve", response_model=schemas.Alert)
def resolve_alert(
    alert_id: int,
    db: Session = Depends(get_db)
):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise AlertNotFound(alert_id)
    
    alert.status = "resolved"
    alert.resolved_at = datetime.now()
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/rules/", response_model=List[schemas.AlertRule])
def get_alert_rules(
    device_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.AlertRule)
    if device_id:
        query = query.filter(models.AlertRule.device_id == device_id)
    return query.all()


@router.post("/rules/", response_model=schemas.AlertRule)
def create_alert_rule(
    rule: schemas.AlertRuleCreate,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.id == rule.device_id).first()
    if not device:
        raise DeviceNotFound(str(rule.device_id))
    
    db_rule = models.AlertRule(**rule.dict())
    db.add(db_rule)
    db.commit()
    db.refresh(db_rule)
    return db_rule


@router.put("/rules/{rule_id}", response_model=schemas.AlertRule)
def update_alert_rule(
    rule_id: int,
    rule_update: schemas.AlertRuleCreate,
    db: Session = Depends(get_db)
):
    db_rule = db.query(models.AlertRule).filter(models.AlertRule.id == rule_id).first()
    if not db_rule:
        raise AlertNotFound(rule_id)
    
    for key, value in rule_update.dict().items():
        setattr(db_rule, key, value)
    db.commit()
    db.refresh(db_rule)
    return db_rule


@router.delete("/rules/{rule_id}")
def delete_alert_rule(
    rule_id: int,
    db: Session = Depends(get_db)
):
    db_rule = db.query(models.AlertRule).filter(models.AlertRule.id == rule_id).first()
    if not db_rule:
        raise AlertNotFound(rule_id)
    
    db.delete(db_rule)
    db.commit()
    return {"message": "告警规则删除成功"}
