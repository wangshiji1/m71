from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List

from common.database import get_db
from common import models, schemas
from common.exceptions import PipelineNotFound, AreaNotFound

router = APIRouter()


@router.get("/", response_model=List[schemas.Pipeline])
def get_pipelines(
    area_id: int = None,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    query = db.query(models.Pipeline)
    if area_id:
        query = query.filter(models.Pipeline.area_id == area_id)
    pipelines = query.offset(skip).limit(limit).all()
    return pipelines


@router.get("/{pipeline_id}", response_model=schemas.Pipeline)
def get_pipeline(
    pipeline_id: int,
    db: Session = Depends(get_db)
):
    pipeline = db.query(models.Pipeline).filter(models.Pipeline.id == pipeline_id).first()
    if not pipeline:
        raise PipelineNotFound(pipeline_id)
    return pipeline


@router.post("/", response_model=schemas.Pipeline)
def create_pipeline(
    pipeline: schemas.PipelineCreate,
    db: Session = Depends(get_db)
):
    area = db.query(models.Area).filter(models.Area.id == pipeline.area_id).first()
    if not area:
        raise AreaNotFound(pipeline.area_id)
    
    db_pipeline = models.Pipeline(**pipeline.dict())
    db.add(db_pipeline)
    db.commit()
    db.refresh(db_pipeline)
    return db_pipeline


@router.put("/{pipeline_id}", response_model=schemas.Pipeline)
def update_pipeline(
    pipeline_id: int,
    pipeline_update: schemas.PipelineCreate,
    db: Session = Depends(get_db)
):
    db_pipeline = db.query(models.Pipeline).filter(models.Pipeline.id == pipeline_id).first()
    if not db_pipeline:
        raise PipelineNotFound(pipeline_id)
    
    area = db.query(models.Area).filter(models.Area.id == pipeline_update.area_id).first()
    if not area:
        raise AreaNotFound(pipeline_update.area_id)
    
    for key, value in pipeline_update.dict().items():
        setattr(db_pipeline, key, value)
    db.commit()
    db.refresh(db_pipeline)
    return db_pipeline


@router.delete("/{pipeline_id}")
def delete_pipeline(
    pipeline_id: int,
    db: Session = Depends(get_db)
):
    db_pipeline = db.query(models.Pipeline).filter(models.Pipeline.id == pipeline_id).first()
    if not db_pipeline:
        raise PipelineNotFound(pipeline_id)
    db.delete(db_pipeline)
    db.commit()
    return {"message": "管线删除成功"}


@router.get("/{pipeline_id}/devices")
def get_pipeline_devices(
    pipeline_id: int,
    db: Session = Depends(get_db)
):
    pipeline = db.query(models.Pipeline).filter(models.Pipeline.id == pipeline_id).first()
    if not pipeline:
        raise PipelineNotFound(pipeline_id)
    return pipeline.devices
