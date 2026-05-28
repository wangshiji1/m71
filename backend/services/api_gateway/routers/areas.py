from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from common.database import get_db
from common import models, schemas
from common.exceptions import AreaNotFound

router = APIRouter()


@router.get("/", response_model=List[schemas.Area])
def get_areas(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    areas = db.query(models.Area).offset(skip).limit(limit).all()
    return areas


@router.get("/{area_id}", response_model=schemas.Area)
def get_area(
    area_id: int,
    db: Session = Depends(get_db)
):
    area = db.query(models.Area).filter(models.Area.id == area_id).first()
    if not area:
        raise AreaNotFound(area_id)
    return area


@router.post("/", response_model=schemas.Area)
def create_area(
    area: schemas.AreaCreate,
    db: Session = Depends(get_db)
):
    db_area = models.Area(**area.dict())
    db.add(db_area)
    db.commit()
    db.refresh(db_area)
    return db_area


@router.put("/{area_id}", response_model=schemas.Area)
def update_area(
    area_id: int,
    area_update: schemas.AreaCreate,
    db: Session = Depends(get_db)
):
    db_area = db.query(models.Area).filter(models.Area.id == area_id).first()
    if not db_area:
        raise AreaNotFound(area_id)
    for key, value in area_update.dict().items():
        setattr(db_area, key, value)
    db.commit()
    db.refresh(db_area)
    return db_area


@router.delete("/{area_id}")
def delete_area(
    area_id: int,
    db: Session = Depends(get_db)
):
    db_area = db.query(models.Area).filter(models.Area.id == area_id).first()
    if not db_area:
        raise AreaNotFound(area_id)
    db.delete(db_area)
    db.commit()
    return {"message": "区域删除成功"}


@router.get("/{area_id}/statistics")
def get_area_statistics(
    area_id: int,
    db: Session = Depends(get_db)
):
    area = db.query(models.Area).filter(models.Area.id == area_id).first()
    if not area:
        raise AreaNotFound(area_id)
    
    devices = db.query(models.Device).filter(models.Device.area_id == area_id).all()
    online_count = sum(1 for d in devices if d.is_online)
    
    active_alerts = db.query(models.Alert).join(models.Device).filter(
        models.Device.area_id == area_id,
        models.Alert.status == "active"
    ).count()
    
    return {
        "area_id": area_id,
        "area_name": area.name,
        "total_devices": len(devices),
        "online_devices": online_count,
        "offline_devices": len(devices) - online_count,
        "active_alerts": active_alerts,
        "pipelines_count": len(area.pipelines)
    }
