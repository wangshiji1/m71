from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from datetime import datetime
import logging

from common.database import get_db
from common import models, schemas
from common.config_adapter import ConfigAdapterFactory, get_supported_parameters
from common.redis_client import redis_manager

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/{device_id}/config")
def get_device_config(
    device_id: int,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")
    
    return {
        "device_id": device.id,
        "device_code": device.device_code,
        "protocol_version": device.protocol_version,
        "config_version": device.config_version,
        "last_config_sync": device.last_config_sync,
        "config": device.config or {},
        "supported_parameters": get_supported_parameters(device.protocol_version)
    }


@router.post("/{device_id}/config")
async def set_device_config(
    device_id: int,
    config_data: Dict[str, Any],
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")
    
    is_valid, msg = ConfigAdapterFactory.validate_config(
        device.protocol_version, config_data
    )
    if not is_valid:
        raise HTTPException(status_code=400, detail=f"配置验证失败: {msg}")
    
    adapted_config = ConfigAdapterFactory.adapt_config(
        device.protocol_version, config_data
    )
    
    command = models.DeviceConfigCommand(
        device_id=device_id,
        command_type="config_update",
        config_data=adapted_config,
        status="pending",
        max_retries=3,
        created_by="system"
    )
    db.add(command)
    
    if device.config:
        device.config.update(config_data)
    else:
        device.config = config_data
    device.config_version += 1
    
    db.commit()
    db.refresh(command)
    
    await redis_manager.publish("device_commands", {
        "command_id": command.id,
        "device_code": device.device_code,
        "command_type": "config_update",
        "config_data": adapted_config,
        "timestamp": datetime.now().isoformat()
    })
    
    logger.info(f"配置下发命令已创建: 设备 {device.device_code}, 命令ID {command.id}")
    
    return {
        "command_id": command.id,
        "device_code": device.device_code,
        "status": "pending",
        "adapted_config": adapted_config,
        "message": "配置下发命令已创建，等待终端确认"
    }


@router.get("/{device_id}/commands")
def get_device_commands(
    device_id: int,
    status: str = None,
    limit: int = 20,
    db: Session = Depends(get_db)
):
    device = db.query(models.Device).filter(models.Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="设备不存在")
    
    query = db.query(models.DeviceConfigCommand).filter(
        models.DeviceConfigCommand.device_id == device_id
    )
    
    if status:
        query = query.filter(models.DeviceConfigCommand.status == status)
    
    commands = query.order_by(
        models.DeviceConfigCommand.issued_at.desc()
    ).limit(limit).all()
    
    return commands


@router.post("/commands/{command_id}/ack")
async def acknowledge_command(
    command_id: int,
    response_data: Dict[str, Any],
    db: Session = Depends(get_db)
):
    command = db.query(models.DeviceConfigCommand).filter(
        models.DeviceConfigCommand.id == command_id
    ).first()
    
    if not command:
        raise HTTPException(status_code=404, detail="命令不存在")
    
    success = response_data.get("success", False)
    
    if success:
        command.status = "success"
        command.executed_at = datetime.now()
        command.response = response_data
        
        device = db.query(models.Device).filter(
            models.Device.id == command.device_id
        ).first()
        if device:
            device.last_config_sync = datetime.now()
            db.commit()
        
        logger.info(f"配置命令执行成功: {command_id}")
    else:
        command.retry_count += 1
        if command.retry_count >= command.max_retries:
            command.status = "failed"
            command.error_message = response_data.get("error", "执行失败")
            logger.warning(f"配置命令执行失败，已达最大重试次数: {command_id}")
        else:
            command.status = "retrying"
            logger.info(f"配置命令重试中 ({command.retry_count}/{command.max_retries}): {command_id}")
    
    db.commit()
    
    return {
        "command_id": command_id,
        "status": command.status,
        "retry_count": command.retry_count
    }


@router.post("/commands/{command_id}/retry")
async def retry_command(
    command_id: int,
    db: Session = Depends(get_db)
):
    command = db.query(models.DeviceConfigCommand).filter(
        models.DeviceConfigCommand.id == command_id
    ).first()
    
    if not command:
        raise HTTPException(status_code=404, detail="命令不存在")
    
    if command.status == "success":
        raise HTTPException(status_code=400, detail="命令已成功执行，无需重试")
    
    command.status = "pending"
    command.retry_count = 0
    command.error_message = None
    db.commit()
    
    device = db.query(models.Device).filter(
        models.Device.id == command.device_id
    ).first()
    
    if device:
        await redis_manager.publish("device_commands", {
            "command_id": command.id,
            "device_code": device.device_code,
            "command_type": command.command_type,
            "config_data": command.config_data,
            "timestamp": datetime.now().isoformat()
        })
    
    return {
        "command_id": command_id,
        "status": "pending",
        "message": "命令已重新下发"
    }


@router.get("/adapter/supported-parameters")
def get_adapter_supported_parameters(protocol_version: str = "v1.0"):
    return {
        "protocol_version": protocol_version,
        "supported_parameters": get_supported_parameters(protocol_version)
    }


@router.post("/adapter/preview")
def preview_adapted_config(
    protocol_version: str,
    config_data: Dict[str, Any]
):
    is_valid, msg = ConfigAdapterFactory.validate_config(protocol_version, config_data)
    
    if not is_valid:
        return {
            "valid": False,
            "message": msg,
            "adapted_config": None
        }
    
    adapted_config = ConfigAdapterFactory.adapt_config(protocol_version, config_data)
    
    return {
        "valid": True,
        "original_config": config_data,
        "adapted_config": adapted_config,
        "message": "配置适配预览成功"
    }
