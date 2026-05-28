from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from common.database import get_db
from common import models, schemas
from common.exceptions import DeviceNotFound, DuplicateDeviceCode

router = APIRouter()


@router.get("/", response_model=List[schemas.Device])
def get_devices(
    area_id: Optional[int] = None,
    pipeline_id: Optional[int] = None,
    is_online: Optional[bool] = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(models.Device)
    if area_id:
        query = query.filter(models.Device.area_id == area_id)
    if pipeline_id:
        query = query.filter(models.Device.pipeline_id == pipeline_id)
    if is_online is not None:
        query = query.filter(models.Device.is_online == is_online)
    
    devices = query.offset(skip).limit(limit).all()
    return devices


@router.get("/{device_id}", response_model=schemas.Device)
def get_device(
    device_id: int,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise DeviceNotFound(str(device_id))
    return device


@router.get("/code/{device_code}", response_model=schemas.Device)
def get_device_by_code(
    device_code: str,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.device_code == device_code).first()
    if not device:
        raise DeviceNotFound(device_code)
    return device


@router.post("/", response_model=schemas.Device)
def create_device(
    device: schemas.DeviceCreate,
    db: Session = Depends(get_db)
):
    existing = db.query(models.Device).filter(models.Device.device_code == device.device_code).first()
    if existing:
        raise DuplicateDeviceCode(device.device_code)
    
    db_device = models.Device(**device.dict())
    db.add(db_device)
    db.commit()
    db.refresh(db_device)
    return db_device


@router.put("/{device_id}", response_model=schemas.Device)
def update_device(
    device_id: int,
    device_update: schemas.DeviceUpdate,
    db: Session = Depends(get_db)
):
    db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not db_device:
        raise DeviceNotFound(str(device_id))
    
    update_data = device_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_device, key, value)
    db.commit()
    db.refresh(db_device)
    return db_device


@router.delete("/{device_id}")
def delete_device(
    device_id: int,
    db: Session = Depends(get_db)
):
    db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not db_device:
        raise DeviceNotFound(str(device_id))
    db.delete(db_device)
    db.commit()
    return {"message": "设备删除成功"}


@router.post("/{device_id}/heartbeat")
def device_heartbeat(
    device_id: int,
    db: Session = Depends(get_db)
):
    db_device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not db_device:
        raise DeviceNotFound(str(device_id))
    
    db_device.is_online = True
    db_device.last_heartbeat = datetime.now()
    db.commit()
    return {"message": "心跳更新成功", "timestamp": datetime.now().isoformat()}
